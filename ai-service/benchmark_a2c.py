"""
============================================================================
MBG Smart Logistics — A2C Benchmark Testing Script
============================================================================
Mengukur performa A2C routing secara komprehensif:
  - Membandingkan A2C vs Weighted Heuristic vs Nearest Neighbor
  - Multiple scenarios (5, 10, 15, 20, 30 sekolah)
  - Multiple runs per scenario (statistical significance)
  - Metrik: distance, time, visited, capacity, inference speed

Usage:
    python benchmark_a2c.py                          # Full benchmark
    python benchmark_a2c.py --runs 20                # 20 runs per scenario
    python benchmark_a2c.py --weights a2c_best.pth   # Pakai best weights
    python benchmark_a2c.py --scenarios 5 10 15      # Custom scenario sizes

Output:
    benchmark_results.json   - Hasil lengkap dalam JSON
    benchmark_report.txt     - Laporan yang mudah dibaca
============================================================================
"""

import argparse
import json
import math
import os
import time
from datetime import datetime
from typing import Dict, Any, List

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("benchmark")

# ============================================================================
# Constants
# ============================================================================
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
MAX_SCHOOLS = 50
SCHOOL_FEATURES = 5
GLOBAL_FEATURES = 4
STATE_DIM = GLOBAL_FEATURES + MAX_SCHOOLS * SCHOOL_FEATURES
SPEED_KMH = 30.0


# ============================================================================
# Haversine
# ============================================================================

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
# Neural Networks (sama dengan app.py)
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


# ============================================================================
# State Encoding
# ============================================================================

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
# Test Scenario Generator
# ============================================================================

def generate_test_scenario(n_schools, seed=None):
    if seed is not None:
        np.random.seed(seed)

    depot_lat = -7.9 + np.random.uniform(-0.2, 0.2)
    depot_lng = 112.6 + np.random.uniform(-0.2, 0.2)
    schools = []
    for i in range(n_schools):
        schools.append({
            "id": i,
            "name": f"School_{i+1}",
            "lat": depot_lat + np.random.uniform(-0.08, 0.08),
            "lng": depot_lng + np.random.uniform(-0.08, 0.08),
            "demand": int(np.random.randint(20, 80)),
            "urgency": float(np.random.randint(10, 60)),
        })

    return {
        "depot_lat": depot_lat,
        "depot_lng": depot_lng,
        "schools": schools,
        "vehicle_capacity": 250,
        "max_time_minutes": 250.0,
    }


# ============================================================================
# A2C Routing
# ============================================================================

def run_a2c(actor, scenario):
    depot_lat = scenario["depot_lat"]
    depot_lng = scenario["depot_lng"]
    schools = scenario["schools"]
    vehicle_capacity = scenario["vehicle_capacity"]
    max_time = scenario["max_time_minutes"]
    n_schools = len(schools)
    max_demand = max(s["demand"] for s in schools)
    max_urgency = max(s["urgency"] for s in schools)

    curr_lat, curr_lng = depot_lat, depot_lng
    remaining_capacity = vehicle_capacity
    elapsed_time = 0.0
    visited = set()
    route = []
    total_distance_km = 0.0

    start_time = time.time()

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

        elapsed_time += travel_t
        total_distance_km += dist_km
        remaining_capacity -= school["demand"]
        visited.add(action)
        curr_lat, curr_lng = school["lat"], school["lng"]

        route.append({
            "sequence": len(route) + 1,
            "school_id": school["id"],
            "school_name": school["name"],
            "distance_km": round(dist_km, 3),
            "elapsed_minutes": round(elapsed_time, 1),
        })

    inference_ms = (time.time() - start_time) * 1000

    return {
        "method": "a2c",
        "total_schools_visited": len(visited),
        "total_schools": n_schools,
        "total_distance_km": round(total_distance_km, 3),
        "total_time_minutes": round(elapsed_time, 1),
        "remaining_capacity": remaining_capacity,
        "capacity_used": vehicle_capacity - remaining_capacity,
        "capacity_utilization_pct": round(
            (vehicle_capacity - remaining_capacity) / vehicle_capacity * 100, 1
        ),
        "inference_time_ms": round(inference_ms, 2),
        "all_visited": len(visited) == n_schools,
    }


# ============================================================================
# Weighted Heuristic (dari app.py)
# ============================================================================

def run_heuristic(scenario):
    depot_lat = scenario["depot_lat"]
    depot_lng = scenario["depot_lng"]
    schools = scenario["schools"]
    vehicle_capacity = scenario["vehicle_capacity"]
    max_time = scenario["max_time_minutes"]
    n_schools = len(schools)

    curr_lat, curr_lng = depot_lat, depot_lng
    remaining_capacity = vehicle_capacity
    elapsed_time = 0.0
    unvisited = list(range(n_schools))
    visited = set()
    route = []
    total_distance_km = 0.0

    start_time = time.time()

    while unvisited:
        best_idx = None
        best_score = float("-inf")
        for i in unvisited:
            s = schools[i]
            if s["demand"] > remaining_capacity:
                continue
            t = haversine_minutes(curr_lat, curr_lng, s["lat"], s["lng"])
            if elapsed_time + t > max_time:
                continue
            dist_km = max(haversine_km(curr_lat, curr_lng, s["lat"], s["lng"]), 0.001)
            score = (1.0 / dist_km) + (100.0 / max(s["urgency"], 1))
            if score > best_score:
                best_score = score
                best_idx = i

        if best_idx is None:
            break

        school = schools[best_idx]
        travel_t = haversine_minutes(curr_lat, curr_lng, school["lat"], school["lng"])
        dist_km = haversine_km(curr_lat, curr_lng, school["lat"], school["lng"])

        elapsed_time += travel_t
        total_distance_km += dist_km
        remaining_capacity -= school["demand"]
        visited.add(best_idx)
        curr_lat, curr_lng = school["lat"], school["lng"]

        route.append({
            "sequence": len(route) + 1,
            "school_id": school["id"],
            "school_name": school["name"],
            "distance_km": round(dist_km, 3),
            "elapsed_minutes": round(elapsed_time, 1),
        })
        unvisited.remove(best_idx)

    inference_ms = (time.time() - start_time) * 1000

    return {
        "method": "heuristic",
        "total_schools_visited": len(visited),
        "total_schools": n_schools,
        "total_distance_km": round(total_distance_km, 3),
        "total_time_minutes": round(elapsed_time, 1),
        "remaining_capacity": remaining_capacity,
        "capacity_used": vehicle_capacity - remaining_capacity,
        "capacity_utilization_pct": round(
            (vehicle_capacity - remaining_capacity) / vehicle_capacity * 100, 1
        ),
        "inference_time_ms": round(inference_ms, 2),
        "all_visited": len(visited) == n_schools,
    }


# ============================================================================
# Pure Nearest Neighbor Baseline
# ============================================================================

def run_nearest_neighbor(scenario):
    depot_lat = scenario["depot_lat"]
    depot_lng = scenario["depot_lng"]
    schools = scenario["schools"]
    vehicle_capacity = scenario["vehicle_capacity"]
    max_time = scenario["max_time_minutes"]
    n_schools = len(schools)

    curr_lat, curr_lng = depot_lat, depot_lng
    remaining_capacity = vehicle_capacity
    elapsed_time = 0.0
    unvisited = list(range(n_schools))
    visited = set()
    route = []
    total_distance_km = 0.0

    start_time = time.time()

    while unvisited:
        best_idx = None
        best_dist = float("inf")
        for i in unvisited:
            s = schools[i]
            if s["demand"] > remaining_capacity:
                continue
            t = haversine_minutes(curr_lat, curr_lng, s["lat"], s["lng"])
            if elapsed_time + t > max_time:
                continue
            dist = haversine_km(curr_lat, curr_lng, s["lat"], s["lng"])
            if dist < best_dist:
                best_dist = dist
                best_idx = i

        if best_idx is None:
            break

        school = schools[best_idx]
        travel_t = haversine_minutes(curr_lat, curr_lng, school["lat"], school["lng"])
        dist_km = haversine_km(curr_lat, curr_lng, school["lat"], school["lng"])

        elapsed_time += travel_t
        total_distance_km += dist_km
        remaining_capacity -= school["demand"]
        visited.add(best_idx)
        curr_lat, curr_lng = school["lat"], school["lng"]

        route.append({
            "sequence": len(route) + 1,
            "school_id": school["id"],
            "school_name": school["name"],
            "distance_km": round(dist_km, 3),
            "elapsed_minutes": round(elapsed_time, 1),
        })
        unvisited.remove(best_idx)

    inference_ms = (time.time() - start_time) * 1000

    return {
        "method": "nearest_neighbor",
        "total_schools_visited": len(visited),
        "total_schools": n_schools,
        "total_distance_km": round(total_distance_km, 3),
        "total_time_minutes": round(elapsed_time, 1),
        "remaining_capacity": remaining_capacity,
        "capacity_used": vehicle_capacity - remaining_capacity,
        "capacity_utilization_pct": round(
            (vehicle_capacity - remaining_capacity) / vehicle_capacity * 100, 1
        ),
        "inference_time_ms": round(inference_ms, 2),
        "all_visited": len(visited) == n_schools,
    }


# ============================================================================
# Report Generator
# ============================================================================

def generate_report(results: Dict[str, Any]) -> str:
    lines = []
    lines.append("=" * 78)
    lines.append("  MBG SMART LOGISTICS - A2C BENCHMARK REPORT")
    lines.append("=" * 78)
    lines.append(f"  Generated    : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"  Device       : {DEVICE}")
    lines.append(f"  Runs/scenario: {results['metadata']['runs_per_scenario']}")
    lines.append(f"  Scenarios    : {', '.join(results['metadata']['scenario_sizes'])}")
    lines.append(f"  Weights      : {results['metadata']['weights_path']}")
    if results["metadata"].get("model_info"):
        info = results["metadata"]["model_info"]
        if "best_val_reward" in info:
            lines.append(f"  Best Val Rew : {info['best_val_reward']:.2f}")
        if "training_episodes" in info:
            lines.append(f"  Train Eps    : {info['training_episodes']}")
    lines.append("=" * 78)

    for scenario_name, data in results["scenarios"].items():
        lines.append("")
        lines.append(f"  SCENARIO: {scenario_name}")
        lines.append(f"  {'=' * 74}")

        methods = ["a2c", "heuristic", "nearest_neighbor"]
        available = [m for m in methods if m in data["aggregate"]]

        header = f"  {'Metric':<28}"
        for m in available:
            header += f"| {m.upper():^14}"
        if "a2c" in available and "heuristic" in available:
            header += f"| {'A2C vs HW':^12}"
        lines.append(header)
        lines.append(f"  {'-' * 28}" + "+--------------" * len(available) + ("+--------------" if "a2c" in available and "heuristic" in available else ""))

        metrics = [
            ("Avg Distance (km)", "avg_distance", ".2f", "lower"),
            ("Avg Time (min)", "avg_time", ".1f", "lower"),
            ("Avg Schools Visited", "avg_visited", ".1f", "higher"),
            ("Capacity Util %", "avg_capacity_pct", ".1f", "higher"),
            ("Inference (ms)", "avg_inference_ms", ".2f", "lower"),
            ("All Visited %", "all_visited_pct", ".1f", "higher"),
        ]

        for label, key, fmt, better_dir in metrics:
            row = f"  {label:<28}"
            vals = {}
            for m in available:
                v = data["aggregate"][m].get(key, 0)
                vals[m] = v
                row += f"| {v:^14{fmt}}"

            if "a2c" in vals and "heuristic" in vals:
                a2c_v = vals["a2c"]
                hw_v = vals["heuristic"]
                if hw_v != 0:
                    delta_pct = ((a2c_v - hw_v) / abs(hw_v)) * 100
                    if better_dir == "lower":
                        marker = "+" if delta_pct < 0 else "-"
                    else:
                        marker = "+" if delta_pct > 0 else "-"
                    row += f"| {marker} {delta_pct:>+6.1f}%"
                else:
                    row += f"| {'N/A':^12}"

            lines.append(row)

        if "a2c" in data["aggregate"] and "heuristic" in data["aggregate"]:
            a2c_win = data["aggregate"]["a2c"].get("win_count", 0)
            hw_win = data["aggregate"]["heuristic"].get("win_count", 0)
            total = a2c_win + hw_win
            if total > 0:
                a2c_wr = a2c_win / total * 100
                lines.append(
                    f"  {'-' * 28}" + "+--------------" * len(available) + "+--------------"
                )
                lines.append(f"  {'Win Rate (distance)':<28}| {a2c_wr:^13.1f}%|")

        lines.append("")

    lines.append("=" * 78)
    lines.append("  OVERALL SUMMARY")
    lines.append("=" * 78)

    total_a2c_wins = 0
    total_hw_wins = 0
    a2c_dists = []
    hw_dists = []

    for scenario_name, data in results["scenarios"].items():
        if "a2c" in data["aggregate"] and "heuristic" in data["aggregate"]:
            total_a2c_wins += data["aggregate"]["a2c"].get("win_count", 0)
            total_hw_wins += data["aggregate"]["heuristic"].get("win_count", 0)
            a2c_dists.append(data["aggregate"]["a2c"]["avg_distance"])
            hw_dists.append(data["aggregate"]["heuristic"]["avg_distance"])

    if total_a2c_wins + total_hw_wins > 0:
        overall_wr = total_a2c_wins / (total_a2c_wins + total_hw_wins) * 100
        lines.append(
            f"  Overall A2C Win Rate : {overall_wr:.1f}% "
            f"({total_a2c_wins}/{total_a2c_wins + total_hw_wins} runs)"
        )

    if a2c_dists and hw_dists:
        avg_a2c = np.mean(a2c_dists)
        avg_hw = np.mean(hw_dists)
        if avg_hw != 0:
            improvement = ((avg_hw - avg_a2c) / avg_hw) * 100
            lines.append(f"  Avg Distance Saving  : {improvement:+.1f}% vs heuristic")

    lines.append("")
    lines.append("  LEGEND:")
    lines.append("  + = A2C performs better on this metric")
    lines.append("  - = Heuristic performs better (A2C needs improvement)")
    lines.append("  Distance/Time: lower is better | Visited/Capacity: higher is better")
    lines.append("=" * 78)

    return "\n".join(lines)


# ============================================================================
# Aggregate Helpers
# ============================================================================

def aggregate_runs(runs: List[Dict]) -> Dict:
    dists = [r["total_distance_km"] for r in runs]
    times = [r["total_time_minutes"] for r in runs]
    visited_list = [r["total_schools_visited"] for r in runs]
    cap_pcts = [r["capacity_utilization_pct"] for r in runs]
    infer_ms = [r["inference_time_ms"] for r in runs]
    all_vis = [1 if r["all_visited"] else 0 for r in runs]

    return {
        "avg_distance": round(np.mean(dists), 3),
        "std_distance": round(np.std(dists), 3),
        "min_distance": round(np.min(dists), 3),
        "max_distance": round(np.max(dists), 3),
        "avg_time": round(np.mean(times), 1),
        "avg_visited": round(np.mean(visited_list), 1),
        "avg_capacity_pct": round(np.mean(cap_pcts), 1),
        "avg_inference_ms": round(np.mean(infer_ms), 2),
        "all_visited_pct": round(np.mean(all_vis) * 100, 1),
        "num_runs": len(runs),
    }


# ============================================================================
# Main Benchmark
# ============================================================================

def run_benchmark(args):
    weights_path = args.weights

    actor = None
    model_info = {}
    if os.path.exists(weights_path):
        try:
            checkpoint = torch.load(weights_path, map_location=DEVICE, weights_only=False)
            state_dim = checkpoint.get("state_dim", STATE_DIM)
            max_schools = checkpoint.get("max_schools", MAX_SCHOOLS)
            actor = ActorNetwork(state_dim, max_schools).to(DEVICE)
            actor.load_state_dict(checkpoint["actor"])
            actor.eval()
            logger.info(f"A2C weights loaded from '{weights_path}'")
            if "best_val_reward" in checkpoint:
                model_info["best_val_reward"] = checkpoint["best_val_reward"]
                logger.info(f"   Best validation reward: {checkpoint['best_val_reward']:.2f}")
            if "training_episodes" in checkpoint:
                model_info["training_episodes"] = checkpoint["training_episodes"]
                logger.info(f"   Training episodes: {checkpoint['training_episodes']}")
        except Exception as e:
            logger.error(f"Failed to load weights: {e}")
    else:
        logger.warning(f"Weights '{weights_path}' not found. Testing heuristics only.")

    n_schools_list = args.scenarios
    runs_per_scenario = args.runs

    all_results = {
        "metadata": {
            "timestamp": datetime.now().isoformat(),
            "weights_path": weights_path,
            "runs_per_scenario": runs_per_scenario,
            "scenario_sizes": [str(n) for n in n_schools_list],
            "model_info": model_info,
        },
        "scenarios": {},
    }

    for n_schools in n_schools_list:
        scenario_key = f"{n_schools}_schools"
        logger.info(f"\n{'='*60}")
        logger.info(f"Benchmarking: {n_schools} schools x {runs_per_scenario} runs")
        logger.info(f"{'='*60}")

        a2c_runs = []
        hw_runs = []
        nn_runs = []

        for run_idx in range(runs_per_scenario):
            seed = n_schools * 1000 + run_idx
            scenario = generate_test_scenario(n_schools, seed=seed)

            if actor is not None:
                a2c_result = run_a2c(actor, scenario)
                a2c_runs.append(a2c_result)

            hw_result = run_heuristic(scenario)
            hw_runs.append(hw_result)

            nn_result = run_nearest_neighbor(scenario)
            nn_runs.append(nn_result)

            if (run_idx + 1) % 10 == 0:
                logger.info(f"   Completed {run_idx+1}/{runs_per_scenario} runs")

        scenario_data = {"raw_runs": {}}
        scenario_data["aggregate"] = {}

        if a2c_runs:
            a2c_agg = aggregate_runs(a2c_runs)
            a2c_agg["win_count"] = sum(
                1 for a, h in zip(a2c_runs, hw_runs)
                if a["total_distance_km"] < h["total_distance_km"]
            )
            scenario_data["aggregate"]["a2c"] = a2c_agg
            scenario_data["raw_runs"]["a2c"] = a2c_runs

        hw_agg = aggregate_runs(hw_runs)
        hw_agg["win_count"] = sum(
            1 for a, h in zip(a2c_runs, hw_runs)
            if h["total_distance_km"] < a["total_distance_km"]
        ) if a2c_runs else 0
        scenario_data["aggregate"]["heuristic"] = hw_agg
        scenario_data["raw_runs"]["heuristic"] = hw_runs

        nn_agg = aggregate_runs(nn_runs)
        scenario_data["aggregate"]["nearest_neighbor"] = nn_agg
        scenario_data["raw_runs"]["nearest_neighbor"] = nn_runs

        all_results["scenarios"][scenario_key] = scenario_data

        if a2c_runs:
            logger.info(
                f"   A2C:  avg_dist={a2c_agg['avg_distance']:.2f}km | "
                f"avg_visited={a2c_agg['avg_visited']:.1f} | "
                f"avg_time={a2c_agg['avg_inference_ms']:.2f}ms"
            )
        logger.info(
            f"   HW:   avg_dist={hw_agg['avg_distance']:.2f}km | "
            f"avg_visited={hw_agg['avg_visited']:.1f} | "
            f"avg_time={hw_agg['avg_inference_ms']:.2f}ms"
        )
        logger.info(
            f"   NN:   avg_dist={nn_agg['avg_distance']:.2f}km | "
            f"avg_visited={nn_agg['avg_visited']:.1f} | "
            f"avg_time={nn_agg['avg_inference_ms']:.2f}ms"
        )

    report = generate_report(all_results)

    with open("benchmark_results.json", "w") as f:
        json.dump(all_results, f, indent=2, default=str)
    logger.info("Results saved to benchmark_results.json")

    with open("benchmark_report.txt", "w", encoding="utf-8") as f:
        f.write(report)
    logger.info("Report saved to benchmark_report.txt")

    print("\n" + report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="MBG A2C Benchmark")
    parser.add_argument("--weights", type=str, default="a2c_weights.pth")
    parser.add_argument("--runs", type=int, default=10)
    parser.add_argument("--scenarios", type=int, nargs="+", default=[5, 10, 15, 20, 30])
    args = parser.parse_args()
    run_benchmark(args)
