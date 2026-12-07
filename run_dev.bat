@echo off
echo ===============================
echo Starting Academic Insights (DEV)
echo ===============================

echo.
echo [1] Starting Backend...
start "BACKEND" cmd /k "cd /d %~dp0backend && if exist bac_env\Scripts\activate.bat call bac_env\Scripts\activate.bat && uvicorn app:app --reload"

echo.
echo [2] Starting Frontend...
start "FRONTEND" cmd /k "cd /d %~dp0frontend && if exist fro_env\Scripts\activate.bat call fro_env\Scripts\activate.bat && streamlit run streamlit_app.py"

echo.
echo Backend and Frontend launched in separate windows.
pause
