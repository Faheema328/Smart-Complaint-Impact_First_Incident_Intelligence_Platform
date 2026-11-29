@echo off
title Smart Complaint - Platform Shutdown
color 0C
echo ======================================================================
echo    SMART COMPLAINT - SHUTDOWN UTILITY
echo ======================================================================
echo.

echo Stopping services on Port 8081 (Backend) and Port 5173 (Frontend)...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8081 ^| findstr LISTENING') do (
    echo Stopping Backend process (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    echo Stopping Frontend process (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo ======================================================================
echo  All Smart Complaint services have been cleanly stopped.
echo ======================================================================
echo.
timeout /t 3
