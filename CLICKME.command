#!/bin/bash

# Find the folder this script lives in, no matter where it is
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "           Welcome to GraphApp 📊"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Clear anything already running on these ports
lsof -ti:8000 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null
sleep 1

# Start the backend
echo "▶ Starting backend..."
cd "$DIR/backend"
source venv/bin/activate
uvicorn main:app --port 8000 &
BACKEND_PID=$!

# Start the frontend
echo "▶ Starting frontend..."
cd "$DIR/frontend"
npm run dev -- --port 5173 &
FRONTEND_PID=$!

# Wait for both servers to be ready
echo ""
echo "⏳ Waiting for everything to start up..."
sleep 5

# Open the browser automatically
open http://localhost:5173

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ GraphApp is running!"
echo "  🌐 http://localhost:5173"
echo ""
echo "  Keep this window open while using the app."
echo "  Press Enter here to shut everything down."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
read

# Shut everything down cleanly
echo ""
echo "Shutting down GraphApp..."
kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
lsof -ti:8000 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null
echo "✅ GraphApp stopped. You can close this window."
