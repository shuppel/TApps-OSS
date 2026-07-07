#!/bin/bash
# Simple test script for accountability cron worker

echo "Testing accountability cron worker..."
echo ""

cd "$(dirname "$0")"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Start worker in background
echo "Starting worker on port 9876..."
npx wrangler dev --port 9876 --local > /tmp/worker.log 2>&1 &
WORKER_PID=$!

# Wait for worker to start
echo "Waiting for worker to start..."
sleep 6

# Test the worker
echo ""
echo "Testing worker endpoint..."
RESPONSE=$(curl -s http://localhost:9876)

echo "$RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$RESPONSE"

# Cleanup
kill $WORKER_PID 2>/dev/null
echo ""
echo "Test complete. Check /tmp/worker.log for detailed logs."
