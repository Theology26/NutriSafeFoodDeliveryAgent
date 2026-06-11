# NutriSafe Mobile — Expo React Native App

## Aktor yang Didukung
| Screen | Aktor | Fitur |
|--------|-------|-------|
| **Dispatch** | Dispatcher | Input sekolah, A2C route optimize, lihat jadwal |
| **Inventory** | Petugas Dapur | Scan receipt via kamera/galeri, Vision AI, Nemotron menu |
| **Courier** | Kurir | GPS real-time, progress delivery, konfirmasi tiba |

---

## Cara Jalankan

### 1. Pre-requisite
- Node.js 18+
- Expo Go di HP (Android/iOS) — unduh dari Play Store / App Store
- Go API berjalan di jaringan lokal yang sama

### 2. Install Dependencies
```bash
cd mobile-app
npm install
```

### 3. Jalankan Dev Server
```bash
npx expo start --clear
```

### 4. Buka di HP (Expo Go)
- Scan QR code yang muncul di terminal dengan Expo Go
- App akan terbuka langsung

### 5. Buka di Web (Desktop)
- Tekan `w` di terminal untuk buka di browser
- Atau kunjungi: `http://localhost:8081`

### 6. Login
- Masukkan **Tenant API Key** dari Laravel Admin
- Ubah **Server URL** di "Server Configuration" sesuai IP lokal Go API
  - Contoh: `http://192.168.1.10:8080`

---

## Generate Pre-trained A2C Weights (untuk AI Service)
```bash
cd ai-service
pip install torch --index-url https://download.pytorch.org/whl/cpu
python train_a2c.py
# Output: a2c_weights.pth
```

## Build Docker (AI Service)
```bash
# Copy .env.example ke .env dan isi variabelnya
cp .env.example .env

# Build dengan multi-stage (torch-cpu ~280MB)
docker-compose build ai-service

# Jalankan semua service
docker-compose up -d
```

---

## Struktur Folder

```
mobile-app/
├── app/
│   ├── _layout.tsx          # Root layout (AuthProvider)
│   ├── index.tsx            # Auth redirect
│   ├── login.tsx            # Login screen
│   └── (tabs)/
│       ├── _layout.tsx      # Tab navigation
│       ├── dispatch.tsx     # Dispatcher screen
│       ├── inventory.tsx    # Inventory scan screen
│       └── courier.tsx      # Courier GPS screen
└── src/
    ├── api.ts               # Axios factory + storage helpers
    └── context/
        └── AuthContext.tsx  # Auth state & tenant verification
```
