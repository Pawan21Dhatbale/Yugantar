# Start DnyanSetu local prototype (FastAPI backend + React/Vite frontend)
# Works completely locally in demo mode with zero API keys required.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$py = Join-Path $root "backend\.venv\Scripts\python.exe"
$frontend = Join-Path $root "frontend"

Write-Host "Starting DnyanSetu Backend on http://localhost:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; & '$py' -m uvicorn app.main:app --reload --port 8000"

Write-Host "Starting DnyanSetu Frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontend'; npm.cmd run dev"

Write-Host ""
Write-Host "Frontend : http://localhost:5173" -ForegroundColor White
Write-Host "API Docs : http://localhost:8000/docs" -ForegroundColor White
