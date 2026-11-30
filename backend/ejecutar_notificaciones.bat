@echo off
chcp 65001 >nul
cd C:\Avicontrol\backend
set PYTHONIOENCODING=utf-8
set PYTHONUTF8=1
C:\Avicontrol\backend\venv\Scripts\python.exe manage.py evaluar_notificaciones >> C:\Avicontrol\backend\logs_notificaciones.txt 2>&1