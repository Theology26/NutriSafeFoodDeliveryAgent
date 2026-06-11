@echo off
title Nutri-Safe Delivery SaaS Launcher
echo ===================================================
echo Nutri-Safe Delivery SaaS Platform Launcher
echo ===================================================
echo.

REM Deteksi IP LAN otomatis
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    set LAN_IP=%%a
    goto :found_ip
)
:found_ip
set LAN_IP=%LAN_IP: =%

echo Alamat LAN komputer ini: %LAN_IP%
echo.
echo Select execution mode:
echo [1] Run all services via Docker Compose
echo [2] Run all services locally
echo [3] Exit
echo.
set /p choice="Enter option (1-3): "

if "%choice%"=="1" goto run_docker
if "%choice%"=="2" goto run_local
if "%choice%"=="3" goto end

:run_docker
echo Starting Docker Compose...
start "Mobile App: Expo" cmd /c "cd mobile-app && npx expo start --clear"
docker compose up --build
pause
goto end

:run_local
echo Starting local services...
echo.

REM === 1. Laravel Admin ===
echo [1/6] Central Control Plane (Laravel) on port 8002...
start "Central Plane: Laravel" cmd /c "cd laravel-admin && C:\laragon\bin\php\php-8.5.7-Win32-vs17-x64\php.exe artisan config:cache && C:\laragon\bin\php\php-8.5.7-Win32-vs17-x64\php.exe artisan route:cache && C:\laragon\bin\php\php-8.5.7-Win32-vs17-x64\php.exe artisan view:cache && C:\laragon\bin\php\php-8.5.7-Win32-vs17-x64\php.exe artisan serve --host=0.0.0.0 --port=8002"

timeout /t 2 /nobreak >nul

REM === 2. WebSockets ===
echo [2/6] WebSockets Server (Laravel Reverb) on port 8001...
start "WebSockets: Reverb" cmd /c "cd laravel-admin && C:\laragon\bin\php\php-8.5.7-Win32-vs17-x64\php.exe artisan reverb:start --host=0.0.0.0 --port=8001"

REM === 3. AI Service (GPU) ===
echo [3/6] AI Service (Python + RTX 5050 GPU) on port 9000...
start "AI Service: Python GPU" cmd /c "cd ai-service && .venv\Scripts\python.exe app.py"

REM === 4. Go API Gateway ===
echo [4/6] API Gateway (Golang) on port 8080...
start "API Gateway: Golang" cmd /c "cd golang-api && go run main.go"

REM === 5. Vue Dashboard ===
echo [5/6] Client Dashboard (Vue 3) on port 5173...
start "Client Dashboard: Vue" cmd /c "cd vue-dashboard && npm run dev -- --host 0.0.0.0"

REM === 6. Mobile App (Expo) ===
echo [6/6] Mobile App (Expo) on port 8081...
start "Mobile App: Expo" cmd /c "cd mobile-app && npx expo start --clear"

timeout /t 3 /nobreak >nul

echo.
echo ===================================================
echo SEMUA SERVICE BERJALAN!
echo ===================================================
echo.
echo [Lokal / Komputer ini]
echo   Super Admin Panel : http://localhost:8002/admin
echo   Client Dashboard  : http://localhost:5173
echo   API Gateway       : http://localhost:8080
echo   AI Service        : http://localhost:9000
echo.
echo [LAN / HP / Device Lain]
echo   Super Admin Panel : http://%LAN_IP%:8002/admin
echo   Client Dashboard  : http://%LAN_IP%:5173
echo   API Gateway       : http://%LAN_IP%:8080
echo   AI Service        : http://%LAN_IP%:9000
echo.
echo [Login Akun]
echo   admin@nutrisafe.com    / admin123    (Admin)
echo   kitchen@nutrisafe.com  / kitchen123  (Kitchen)
echo   courier@nutrisafe.com  / courier123  (Courier)
echo.
echo [Filament SuperAdmin]
echo   http://localhost:8002/admin
echo   admin@nutrisafe.com / admin123
echo.
echo [Mobile App]
echo   Scan QR dari Expo Go di HP
echo   Login pakai email + password
echo   Role auto-detect dari server
echo ===================================================
echo.
pause

:end
echo Exiting launcher.
