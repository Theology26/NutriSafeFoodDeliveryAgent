# 🥗 NutriSafe — MBG Smart Logistics & SaaS Platform

NutriSafe is a cutting-edge **Multi-Tenant (SaaS) Smart Logistics and Meal Planning Platform** built specifically for Indonesia's *Makanan Bergizi Gratis (MBG)* school feeding program. The platform features role-based workflows for Admins (Dispatchers), Kitchen Staff, and Couriers, integrated with advanced Llama-3.2-Vision AI, Nemotron-70B decision-making, and an Actor-Critic (A2C) Reinforcement Learning model for temperature and spoilage-aware routing.

---

## 🛠 Technology Stack

- **Gateway API (Go):** Gin, GORM, MySQL connection pooling, multi-tenant router, and middleware auth plane.
- **Control Plane (Laravel):** Filament Admin Panel (SaaS tenant setup and config, SQLite database).
- **AI Service (Python):** FastAPI, PyTorch (GPU inference), NVIDIA NIM APIs (Llama-3.2-90B-Vision and Nemotron-70B-Instruct).
- **Mobile Application (Expo):** React Native (Expo Go), React Navigation, Axios, Native Map Components.
- **Map & Routing (OSRM & TileServer):** OpenStreetMap engine running locally for tile rendering and distance/ETA computation.

---

## 📂 Directory Structure

```bash
├── golang-api/          # Go API Gateway (Gin, GORM, MySQL tenant routing)
├── laravel-admin/       # SaaS Control Plane & SuperAdmin (Filament, SQLite)
├── ai-service/          # Python AI Microservice (PyTorch A2C, FastAPI, NIM client)
├── mobile-app/          # Cross-platform Expo React Native app (iOS & Android)
├── mysql-init/          # SQL startup scripts for initializing tenant MySQL databases
├── start-all.bat        # Interactive execution controller script for Windows
├── docker-compose.yml   # Multi-container cluster configuration
└── README.md            # Comprehensive project documentation
```

---

## 🚀 Key Feature Highlights

### 1. 🍳 Kitchen / Dapur Section
- **Receipt Vision Scanner:** Pushes receipts through Llama-3.2-90B-Vision, extracting scanned items as editable drafts.
- **Draft Editor UI:** Review and adjust ingredient names, quantities, urgency durations, and risk levels before saving them to the database.
- **Database Stock View:** Displays real-time database stock of ingredients fetched from the tenant's dedicated MySQL schema.
- **Cumulative Stock AI Suggestion:** Fetches meal suggestions from Nemotron-70B dynamically (temperature set to `0.85`) using all cumulative stock in the database.
- **Consumption Checklist:** Toggles and deducts selected database ingredients dynamically on menu activation.

### 2. 🗺 Dispatcher / Admin Section
- **Address Geocoding:** Search addresses instantly through the OpenStreetMap Nominatim engine to capture Lat/Lng coordinates.
- **Dynamic Courier Assignment:** Assign tasks to active couriers fetched dynamically from the control plane.
- **Menu Assignment:** Choose menus and categories for schools to calculate custom spoilage profiles.
- **A2C Spoilage-Aware Routing:** Runs a Deep Reinforcement Learning Actor-Critic algorithm combined with Q10 thermal spoilage physics to organize routing sequences so high-risk food (e.g., coconut milk/santan) reaches schools before spoiling.

### 3. 🛵 Courier / Kurir Section
- **Live Sync & Route Mapping:** Auto-syncs optimized routes dynamically. Displays markers and sheet-timeline sequences showing school coordinates and menu details.
- **Status Updates & GPS Tracking:** Enables couriers to begin GPS updates and confirm pickups or deliveries.

---

## 📥 Getting Started & Installation

### Prerequisite Setup
1. **Local MySQL Server:** Ensure a local MySQL server is running (e.g., Laragon or MySQL Installer) on port `3306` with credentials `root` (no password).
2. **NVIDIA API Key:** Configure your key in `ai-service/.env` as `NVIDIA_API_KEY=nvapi-...` to call the NIM endpoints.

### Method 1: Using the Interactive Launcher (Windows Host)
Simply run the interactive batch script located in the root directory:
```bash
./start-all.bat
```
*Choose **Option [2]** to run all services locally on the host machine.*

### Method 2: Docker Compose Cluster
To run the entire suite in a unified Docker network:
```bash
docker compose up --build
```

---

## 🔐 Seeding & Active Test Accounts

Seed accounts are automatically generated during database setup. Open the Mobile App or Dashboard and log in using any of the credentials below:

| Email | Password | Role | Tenant Association | API Key |
|---|---|---|---|---|
| `admin@nutrisafe.com` | `admin123` | **Admin (Dispatcher)** | Restaurant Sehat Jaya (Tenant 1) | `nutri_key_001_restaurant` |
| `kitchen@nutrisafe.com` | `kitchen123` | **Kitchen (Dapur)** | Restaurant Sehat Jaya (Tenant 1) | `nutri_key_001_restaurant` |
| `courier@nutrisafe.com` | `courier123` | **Courier A (Kurir)** | Restaurant Sehat Jaya (Tenant 1) | `nutri_key_001_restaurant` |
| `courier2@nutrisafe.com` | `courier123` | **Courier B (Kurir)** | Restaurant Sehat Jaya (Tenant 1) | `nutri_key_001_restaurant` |
| `admin2@nutrisafe.com` | `admin123` | **Admin (Dispatcher)** | Catering Berkah (Tenant 2) | `nutri_key_002_catering` |
| `kitchen2@nutrisafe.com` | `kitchen123` | **Kitchen (Dapur)** | Catering Berkah (Tenant 2) | `nutri_key_002_catering` |
| `courier3@nutrisafe.com` | `courier123` | **Courier C (Kurir)** | Catering Berkah (Tenant 2) | `nutri_key_002_catering` |
| `superadmin@nutrisafe.com` | `superadmin123` | **SuperAdmin** | Global SaaS Control Plane | - |
