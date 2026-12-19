#!/usr/bin/env bash
set -e
echo "Terminal 1: cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000"
echo "Terminal 2: cd frontend && npm run dev"
