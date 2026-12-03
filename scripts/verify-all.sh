#!/usr/bin/env bash
set -euo pipefail

echo "1. Building shared packages..."
npm run build:packages

echo "2. Typechecking all workspaces..."
npm run typecheck

echo "3. Running Local API security, tenant isolation & approval tests..."
npm run test:api

echo "4. Running Web Vitest suite..."
npm run test:web

echo "5. Running Mobile structure & safety tests..."
npm run test:mobile

echo "6. Building Web production bundle..."
npm run build:web

echo "ALL CHECKS PASSED."
