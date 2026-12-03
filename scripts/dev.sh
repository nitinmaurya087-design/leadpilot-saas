#!/usr/bin/env bash
set -euo pipefail

echo "Building shared packages..."
npm run build:packages

echo "Starting LeadPilot Local API on http://localhost:8080 ..."
npm --workspace=@leadpilot/local-api run dev &
API_PID=$!

trap "kill $API_PID 2>/dev/null || true" EXIT

echo "Starting LeadPilot Web App on http://localhost:5173 ..."
npm --workspace=@leadpilot/web run dev
