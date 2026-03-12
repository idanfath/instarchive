#!/bin/bash

echo "Stopping Instagram Archive Viewer servers..."

# Try to kill processes using port 3000 (NPX)
PID_3000=$(lsof -t -i:3000)
if [ ! -z "$PID_3000" ]; then
    echo "Stopping NPX server (Port 3000)..."
    kill -9 $PID_3000
fi

# Try to kill processes using port 8000 (Python)
PID_8000=$(lsof -t -i:8000)
if [ ! -z "$PID_8000" ]; then
    echo "Stopping Python server (Port 8000)..."
    kill -9 $PID_8000
fi

echo "Done. All servers have been stopped."
