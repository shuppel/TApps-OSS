#!/bin/bash
# Test Fireworks AI endpoints locally
# Usage: ./test-fireworks.sh <your_fireworks_api_key>

FIREWORKS_KEY="${1:-$FIREWORKS_API_KEY}"

if [ -z "$FIREWORKS_KEY" ]; then
    echo "Error: Please provide your Fireworks API key"
    echo "Usage: ./test-fireworks.sh fw_your_key_here"
    exit 1
fi

echo "=========================================="
echo "Testing Fireworks AI Endpoints"
echo "=========================================="

# Test 1: Health check
echo -e "\n1. Testing Functions are running..."
curl -s http://localhost:8787/api/resume/parse -X POST \
    -H "Content-Type: application/json" \
    -d '{"content": "test"}' | head -c 200
echo -e "\n"

# Test 2: Skills categorization (no auth required for basic test)
echo -e "\n2. Testing Skills Categorization..."
curl -s -X POST http://localhost:8787/api/resume/categorize-skills \
    -H "Content-Type: application/json" \
    -d '{
        "skills": ["JavaScript", "Python", "React", "AWS", "Leadership", "Communication"],
        "targetRoles": ["Senior Engineer"]
    }' | jq . 2>/dev/null || echo "Response received (install jq for pretty printing)"

echo -e "\n\n=========================================="
echo "Tests complete!"
echo "=========================================="
echo ""
echo "Note: Most endpoints require authentication."
echo "To fully test:"
echo "1. Start the dev server: pnpm dev"
echo "2. Log in through the frontend"
echo "3. Use your browser's dev tools to copy the Authorization token"
echo "4. Replace YOUR_TEST_TOKEN in the curl commands above"
