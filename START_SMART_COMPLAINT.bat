@echo off
title Smart Complaint - Platform Launcher
color 0B
echo ======================================================================
echo    SMART COMPLAINT - IMPACT-FIRST INCIDENT INTELLIGENCE PLATFORM
echo    Dhaanish Chennai College of Engineering (DACE)
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/3] Starting Spring Boot Backend (Port 8081)...
start "Smart Complaint - Backend Engine (Port 8081)" cmd /k "cd backend && mvnw.cmd spring-boot:run"

echo [2/3] Waiting for Backend to initialize...
timeout /t 8 /nobreak >nul

echo [3/3] Starting Frontend Dev Server (Port 5173)...
start "Smart Complaint - Frontend Portal (Port 5173)" cmd /k "cd frontend && npm run dev"

echo.
echo Waiting for servers to be ready...
timeout /t 5 /nobreak >nul

echo Opening browser at http://localhost:5173 ...
start http://localhost:5173/

echo.
echo ======================================================================
echo  Platform is now running!
echo  - Frontend: http://localhost:5173
echo  - Backend:  http://localhost:8081
echo.
echo  Keep the opened terminal windows running while using the platform.
echo  To stop the platform anytime, run: STOP_SMART_COMPLAINT.bat
echo ======================================================================
echo.
pause
