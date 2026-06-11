"""
============================================================================
MBG Smart Logistics — A2C Training Script v3 (Optimized)
============================================================================
Key improvements over v2:
  - Reward: distance-first (primary), urgency (tiebreaker)
  - Realistic scenarios: lower demands, higher capacity → more schools visited
  - Longer curriculum per phase for deeper learning
  - No premature early stopping (patience=20)
  - GAE (Generalized Advantage Estimation) for smoother training
  - Proper reward normalization

Usage:
    python train_a2c.py --episodes 20000
    python train_a2c.py --resume --episodes 30000
============================================================================
"""

import argparse
import json
import math
import os
import time
from datetime import datetime

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
import torch.nn.functional as F

import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("a2c-v3")

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
MAX_SCHOOLS = 50
SCHOOL_FEATURES = 5
GLOBAL_FEATURES = 4
STATE_DIM = GLOBAL_FEATURES + MAX_SCHOOLS * SCHOOL_FEATURES
SPEED_KMH = 30.0
WEIGHTS_PATH = "a2c_weights.pth"
BEST_WEIGHTS_PATH = "a2c_best.pth"
CHECKPOINT_DIR = "checkpoints"
HISTORY_PATH = "training_history.json"
SUMMARY_PATH = "training_summary.txt"


def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def haversine_minutes(lat1, lon1, lat2, lon2, speed=SPEED_KMH):
    return (haversine_km(lat1, lon1, lat2, lon2) / speed) * 60.0


# ============================================================================
# Neural Networks (HARUS SAMA dengan app.py)
# ============================================================================

class ActorNetwork(nn.Module):
    def __init__(self, state_dim, max_schools):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(state_dim, 256), nn.LayerNorm(256), nn.ReLU(),
            nn.Linear(256, 128), nn.ReLU(),
            nn.Linear(128, max_schools),
        )

    def forward(self, x):
        return self.net(x)


class CriticNetwork(nn.Module):
    def __init__(self, state_dim):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(state_dim, 256), nn.LayerNorm(256), nn.ReLU(),
            nn.Linear(256, 128), nn.ReLU(),
            nn.Linear(128, 1),
        )

    def forward(self, x):
        return self.net(x).squeeze(-1)


def encode_state(curr_lat, curr_lng, capacity_ratio, elapsed_ratio,
                 schools, visited, max_demand, max_urgency):
    state = [curr_lat / 90.0, curr_lng / 180.0, capacity_ratio, elapsed_ratio]
    for i in range(MAX_SCHOOLS):
        if i < len(schools):
            s = schools[i]
            state.extend([
                s["lat"] / 90.0, s["lng"] / 180.0,
                s["demand"] / max(max_demand, 1),
                s["urgency"] / max(max_urgency, 1),
                1.0 if i in visited else 0.0,
            ])
        else:
            state.extend([0.0, 0.0, 0.0, 0.0, 0.0])
    return torch.tensor(state, dtype=torch.float32, device=DEVICE)


# ============================================================================
# Scenario Generator (Realistic untuk MBG)
# ============================================================================

def generate_scenario(n_schools, difficulty="normal"):
    depot_lat = -7.9 + np.random.uniform(-0.3, 0.3)
    depot_lng = 112.6 + np.random.uniform(-0.3, 0.3)

    if difficulty == "easy":
        spread = 0.03
        demand_range = (5, 20)
        urgency_range = (30, 90)
        vehicle_capacity = 300
        max_time = 300.0
    elif difficulty == "hard":
        spread = 0.06
        demand_range = (10, 35)
        urgency_range = (10, 45)
        vehicle_capacity = 200
        max_time = 200.0
    else:
        spread = 0.04
        demand_range = (8, 25)
        urgency_range = (15, 60)
        vehicle_capacity = 250
        max_time = 250.0

    schools = []
    for i in range(n_schools):
        schools.append({
            "id": i,
            "lat": depot_lat + np.random.uniform(-spread, spread),
            "lng": depot_lng + np.random.uniform(-spread, spread),
            "demand": int(np.random.randint(*demand_range)),
            "urgency": float(np.random.randint(*urgency_range)),
        })

    return depot_lat, depot_lng, schools, vehicle_capacity, max_time


# ============================================================================
# Reward Function (v4: Urgency-First, Distance as Tiebreaker)
# ============================================================================

def compute_step_reward(dist_km, travel_time_min, school, max_urgency,
                        schools_visited_so_far, total_schools,
                        remaining_capacity, vehicle_capacity):
    """
    Reward v4 — Urgency-First Optimization:
      1. Sisa Waktu (Urgency)  : PRIMARY — bonus besar untuk selamatkan makanan mepet,
                                 penalize berat jika makanan terlanjur basi.
      2. Jarak (Distance)      : TIEBREAKER — penalti kecil agar rute tidak berantakan.
    """
    sisa_waktu_setelah_jalan = school["urgency"] - travel_time_min

    if sisa_waktu_setelah_jalan < 0:
        reward = -40.0
    else:
        urgency_score = (max_urgency - school["urgency"]) / max(max_urgency, 1)
        reward = urgency_score * 15.0

    reward -= dist_km * 0.1
    reward -= travel_time_min * 0.05

    if schools_visited_so_far == total_schools:
        reward += 20.0

    progress = schools_visited_so_far / max(total_schools, 1)
    reward += progress * 2.0

    return reward


# ============================================================================
# Curriculum
# ============================================================================

def get_curriculum_params(episode, total_episodes):
    progress = episode / total_episodes
    if progress < 0.15:
        return 3, 5, "easy"
    elif progress < 0.35:
        return 4, 8, "easy"
    elif progress < 0.55:
        return 5, 10, "normal"
    elif progress < 0.75:
        return 6, 12, "normal"
    elif progress < 0.90:
        return 8, 15, "hard"
    else:
        return 5, 15, "mixed"


# ============================================================================
# Validation
# ============================================================================

def run_validation(actor, n_episodes=100):
    actor.eval()
    total_rewards = []
    total_visited = []
    total_distances = []
    completion_count = 0

    for _ in range(n_episodes):
        n_schools = np.random.randint(3, 13)
        depot_lat, depot_lng, schools, vehicle_capacity, max_time = generate_scenario(
            n_schools, difficulty="normal"
        )

        max_demand = max(s["demand"] for s in schools)
        max_urgency = max(s["urgency"] for s in schools)

        curr_lat, curr_lng = depot_lat, depot_lng
        remaining_capacity = vehicle_capacity
        elapsed_time = 0.0
        visited = set()
        episode_reward = 0.0
        total_dist = 0.0

        while len(visited) < n_schools:
            state = encode_state(
                curr_lat, curr_lng,
                remaining_capacity / vehicle_capacity,
                elapsed_time / max_time,
                schools, visited, max_demand, max_urgency,
            )

            with torch.no_grad():
                logits = actor(state)

            mask = torch.full((MAX_SCHOOLS,), float("-inf"), device=DEVICE)
            for i, s in enumerate(schools):
                if i not in visited and s["demand"] <= remaining_capacity:
                    t = haversine_minutes(curr_lat, curr_lng, s["lat"], s["lng"])
                    if elapsed_time + t <= max_time:
                        mask[i] = 0.0

            masked_logits = logits + mask
            if torch.all(torch.isinf(masked_logits)):
                break

            action = torch.argmax(masked_logits).item()
            school = schools[action]
            travel_t = haversine_minutes(curr_lat, curr_lng, school["lat"], school["lng"])
            dist_km = haversine_km(curr_lat, curr_lng, school["lat"], school["lng"])

            reward = compute_step_reward(
                dist_km, travel_t, school, max_urgency,
                len(visited) + 1, n_schools,
                remaining_capacity - school["demand"], vehicle_capacity,
            )
            episode_reward += reward
            total_dist += dist_km

            curr_lat, curr_lng = school["lat"], school["lng"]
            elapsed_time += travel_t
            remaining_capacity -= school["demand"]
            visited.add(action)

        if len(visited) == n_schools:
            completion_count += 1

        total_rewards.append(episode_reward)
        total_visited.append(len(visited))
        total_distances.append(total_dist)

    actor.train()
    return {
        "avg_reward": np.mean(total_rewards),
        "avg_visited": np.mean(total_visited),
        "avg_distance_km": np.mean(total_distances),
        "completion_rate": completion_count / n_episodes * 100,
        "min_reward": np.min(total_rewards),
        "max_reward": np.max(total_rewards),
    }


# ============================================================================
# Checkpoint Management
# ============================================================================

def save_checkpoint(actor, critic, optimizer, scheduler, episode, best_val_reward, path):
    os.makedirs(os.path.dirname(path) if os.path.dirname(path) else ".", exist_ok=True)
    torch.save({
        "actor": actor.state_dict(),
        "critic": critic.state_dict(),
        "optimizer": optimizer.state_dict(),
        "scheduler": scheduler.state_dict() if scheduler else None,
        "episode": episode,
        "best_val_reward": best_val_reward,
        "state_dim": STATE_DIM,
        "max_schools": MAX_SCHOOLS,
    }, path)


def load_checkpoint(path, actor, critic, optimizer, scheduler):
    checkpoint = torch.load(path, map_location=DEVICE, weights_only=False)
    actor.load_state_dict(checkpoint["actor"])
    critic.load_state_dict(checkpoint["critic"])
    optimizer.load_state_dict(checkpoint["optimizer"])
    if scheduler and checkpoint.get("scheduler"):
        scheduler.load_state_dict(checkpoint["scheduler"])
    start_episode = checkpoint.get("episode", 0) + 1
    best_val_reward = checkpoint.get("best_val_reward", float("-inf"))
    logger.info(f"Checkpoint loaded from '{path}' - resuming from ep {start_episode}")
    return start_episode, best_val_reward


def save_weights(actor, critic, path, extra_metadata=None):
    data = {
        "actor": actor.state_dict(),
        "critic": critic.state_dict(),
        "state_dim": STATE_DIM,
        "max_schools": MAX_SCHOOLS,
    }
    if extra_metadata:
        data.update(extra_metadata)
    torch.save(data, path)


class TrainingHistory:
    def __init__(self, path=HISTORY_PATH):
        self.path = path
        self.episodes = []
        self.metadata = {
            "start_time": datetime.now().isoformat(),
            "device": str(DEVICE),
            "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu",
        }

    def log(self, episode, metrics):
        entry = {"episode": episode, "timestamp": datetime.now().isoformat()}
        entry.update(metrics)
        self.episodes.append(entry)

    def save(self):
        data = {"metadata": self.metadata, "episodes": self.episodes}
        with open(self.path, "w") as f:
            json.dump(data, f, indent=2)

    def load(self):
        if os.path.exists(self.path):
            with open(self.path, "r") as f:
                data = json.load(f)
            self.episodes = data.get("episodes", [])
            return True
        return False


# ============================================================================
# GAE (Generalized Advantage Estimation)
# ============================================================================

def compute_gae(rewards, values, gamma=0.99, lam=0.95):
    """GAE(lambda) — smoother advantage estimation than raw returns."""
    advantages = []
    gae = 0.0
    # Append a terminal value of 0
    values_ext = values + [torch.tensor(0.0, device=DEVICE)]

    for t in reversed(range(len(rewards))):
        delta = rewards[t] + gamma * values_ext[t + 1] - values_ext[t]
        gae = delta + gamma * lam * gae
        advantages.insert(0, gae)

    returns = [a + v for a, v in zip(advantages, values)]
    return advantages, returns


# ============================================================================
# Main Training Loop
# ============================================================================

def train(args):
    actor = ActorNetwork(STATE_DIM, MAX_SCHOOLS).to(DEVICE)
    critic = CriticNetwork(STATE_DIM).to(DEVICE)
    optimizer = optim.Adam(
        list(actor.parameters()) + list(critic.parameters()),
        lr=args.lr,
        weight_decay=1e-5,
    )
    scheduler = optim.lr_scheduler.CosineAnnealingLR(
        optimizer, T_max=args.episodes, eta_min=1e-6,
    )

    history = TrainingHistory()
    start_episode = 0
    best_val_reward = float("-inf")
    patience_counter = 0

    if args.resume:
        ckpt = os.path.join(CHECKPOINT_DIR, "latest.pth")
        if os.path.exists(ckpt):
            start_episode, best_val_reward = load_checkpoint(ckpt, actor, critic, optimizer, scheduler)
            history.load()

    actor.train()
    critic.train()

    gamma = args.gamma
    entropy_coef = args.entropy_coef
    value_coef = args.value_coef
    gae_lambda = 0.95
    total_episodes = args.episodes

    logger.info("=" * 70)
    logger.info("A2C Training v3 (Optimized)")
    logger.info(f"   Episodes     : {total_episodes}")
    logger.info(f"   LR           : {args.lr} (CosineAnnealing -> 1e-6)")
    logger.info(f"   Gamma        : {gamma}")
    logger.info(f"   GAE Lambda   : {gae_lambda}")
    logger.info(f"   Entropy Coef : {entropy_coef}")
    logger.info(f"   Device       : {DEVICE} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'N/A'})")
    logger.info("=" * 70)

    training_start = time.time()
    running_reward = 0.0
    reward_history = []

    for ep in range(start_episode, total_episodes):
        min_ns, max_ns, difficulty = get_curriculum_params(ep, total_episodes)
        n_schools = np.random.randint(min_ns, max_ns + 1)
        if difficulty == "mixed":
            difficulty = np.random.choice(["easy", "normal", "hard"])

        depot_lat, depot_lng, schools, vehicle_capacity, max_time = generate_scenario(
            n_schools, difficulty=difficulty,
        )

        max_demand = max(s["demand"] for s in schools)
        max_urgency = max(s["urgency"] for s in schools)

        curr_lat, curr_lng = depot_lat, depot_lng
        remaining_capacity = vehicle_capacity
        elapsed_time = 0.0
        visited = set()
        log_probs, values_list, rewards = [], [], []

        while len(visited) < n_schools:
            state = encode_state(
                curr_lat, curr_lng,
                remaining_capacity / vehicle_capacity,
                elapsed_time / max_time,
                schools, visited, max_demand, max_urgency,
            )

            logits = actor(state)
            value = critic(state)

            mask = torch.full((MAX_SCHOOLS,), float("-inf"), device=DEVICE)
            for i, s in enumerate(schools):
                if i not in visited and s["demand"] <= remaining_capacity:
                    t = haversine_minutes(curr_lat, curr_lng, s["lat"], s["lng"])
                    if elapsed_time + t <= max_time:
                        mask[i] = 0.0

            masked_logits = logits + mask
            if torch.all(torch.isinf(masked_logits)):
                break

            probs = F.softmax(masked_logits, dim=0)
            dist = torch.distributions.Categorical(probs)
            action = dist.sample()
            log_probs.append(dist.log_prob(action))
            values_list.append(value)

            idx = action.item()
            s = schools[idx]
            travel_t = haversine_minutes(curr_lat, curr_lng, s["lat"], s["lng"])
            dist_km = haversine_km(curr_lat, curr_lng, s["lat"], s["lng"])

            reward = compute_step_reward(
                dist_km, travel_t, s, max_urgency,
                len(visited) + 1, n_schools,
                remaining_capacity - s["demand"], vehicle_capacity,
            )
            rewards.append(reward)

            curr_lat, curr_lng = s["lat"], s["lng"]
            elapsed_time += travel_t
            remaining_capacity -= s["demand"]
            visited.add(idx)

        if not log_probs:
            continue

        # GAE advantage estimation
        values_detached = [v.detach() for v in values_list]
        advantages, returns = compute_gae(rewards, values_detached, gamma, gae_lambda)

        advantages_t = torch.stack(advantages)
        returns_t = torch.stack(returns)
        log_probs_t = torch.stack(log_probs)
        values_t = torch.stack(values_list)

        # Normalize advantages
        adv_std = advantages_t.std()
        if len(advantages) > 1 and not torch.isnan(adv_std) and adv_std > 0:
            advantages_t = (advantages_t - advantages_t.mean()) / (adv_std + 1e-8)

        actor_loss = -(log_probs_t * advantages_t).mean()
        critic_loss = F.mse_loss(values_t, returns_t)
        entropy = -(log_probs_t * log_probs_t.exp()).mean()
        loss = actor_loss + value_coef * critic_loss - entropy_coef * entropy

        optimizer.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(actor.parameters(), 0.5)
        nn.utils.clip_grad_norm_(critic.parameters(), 0.5)
        optimizer.step()
        scheduler.step()

        ep_reward = sum(rewards)
        avg_reward_per_step = ep_reward / max(len(rewards), 1)
        reward_history.append(avg_reward_per_step)

        if (ep + 1) % 100 == 0:
            recent = reward_history[-100:]
            avg_r = np.mean(recent)
            current_lr = optimizer.param_groups[0]["lr"]
            visited_pct = len(visited) / n_schools * 100

            logger.info(
                f"Ep {ep+1:>6}/{total_episodes} | "
                f"Reward={ep_reward:>7.2f} | Avg/Step={avg_reward_per_step:>6.2f} | Avg100={avg_r:>7.2f} | "
                f"Visited={len(visited)}/{n_schools} ({visited_pct:.0f}%) | "
                f"Entropy={entropy.item():.4f} | LR={current_lr:.6f} | {difficulty}"
            )
            history.log(ep + 1, {
                "reward": round(ep_reward, 4),
                "avg_reward_per_step": round(avg_reward_per_step, 4),
                "avg_reward_100": round(avg_r, 4),
                "loss": round(loss.item(), 6),
                "actor_loss": round(actor_loss.item(), 6),
                "critic_loss": round(critic_loss.item(), 6),
                "entropy": round(entropy.item(), 4),
                "learning_rate": current_lr,
                "curriculum_difficulty": difficulty,
                "n_schools": n_schools,
                "schools_visited": len(visited),
                "visited_pct": round(visited_pct, 1),
            })

        if (ep + 1) % 1000 == 0 and ep > 0:
            logger.info("  >> Validation (100 episodes)...")
            val = run_validation(actor, n_episodes=100)

            logger.info(
                f"  >> Val | Reward={val['avg_reward']:.2f} | "
                f"Visited={val['avg_visited']:.2f} | "
                f"Dist={val['avg_distance_km']:.2f}km | "
                f"Completion={val['completion_rate']:.0f}%"
            )

            if val["avg_reward"] > best_val_reward:
                best_val_reward = val["avg_reward"]
                save_weights(actor, critic, BEST_WEIGHTS_PATH, {
                    "best_val_reward": best_val_reward,
                    "best_at_episode": ep + 1,
                })
                logger.info(f"  >> [BEST] Saved! (reward={best_val_reward:.2f})")
                patience_counter = 0
            else:
                patience_counter += 1
                logger.info(f"  >> No improvement ({patience_counter}/20)")

            save_checkpoint(actor, critic, optimizer, scheduler, ep,
                            best_val_reward, os.path.join(CHECKPOINT_DIR, f"ckpt_ep{ep+1}.pth"))
            save_checkpoint(actor, critic, optimizer, scheduler, ep,
                            best_val_reward, os.path.join(CHECKPOINT_DIR, "latest.pth"))
            history.save()

            if patience_counter >= 20:
                logger.info("  >> Early stopping (20 checks without improvement)")
                break

    total_time = time.time() - training_start

    save_weights(actor, critic, WEIGHTS_PATH, {
        "training_episodes": ep + 1,
        "best_val_reward": best_val_reward,
        "training_time_seconds": total_time,
    })
    save_checkpoint(actor, critic, optimizer, scheduler, ep, best_val_reward,
                    os.path.join(CHECKPOINT_DIR, "latest.pth"))
    history.metadata["end_time"] = datetime.now().isoformat()
    history.metadata["total_time_sec"] = round(total_time, 2)
    history.metadata["best_val_reward"] = round(best_val_reward, 2)
    history.save()

    sep = "=" * 70
    logger.info("\n" + "\n".join([
        sep, "A2C Training v3 Complete!", sep,
        f"Episodes    : {ep + 1}",
        f"Time        : {total_time/60:.1f} min",
        f"Best Reward : {best_val_reward:.2f}",
        f"Device      : {DEVICE} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'N/A'})",
        f"GPU Name    : {torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'N/A'}",
        sep,
    ]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--episodes", type=int, default=20000)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--gamma", type=float, default=0.99)
    parser.add_argument("--entropy-coef", type=float, default=0.005)
    parser.add_argument("--value-coef", type=float, default=0.5)
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    train(args)
