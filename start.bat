@echo off
chcp 65001 >nul
title VKamera - 3D Avatar Virtual Camera
cd /d "%~dp0"

echo ============================================
echo   VKamera ishga tushmoqda...
echo   Brauzer avtomatik ochiladi: http://localhost:5500
echo   To'xtatish: shu oynani yoping (yoki Ctrl+C)
echo ============================================
echo.

rem Brauzerni 2 soniyadan keyin ochamiz (server tayyor bo'lishi uchun)
start "" cmd /c "timeout /t 2 >nul & start http://localhost:5500"

rem Serverni ishga tushiramiz (py launcher yoki python)
where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server 5500
) else (
  python -m http.server 5500
)

if %errorlevel% neq 0 (
  echo.
  echo [XATO] Python topilmadi. Python o'rnating: https://www.python.org/downloads/
  echo O'rnatishda "Add Python to PATH" belgilanishi kerak.
  pause
)
