#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
root=$PWD
tmp=$(mktemp -d)
(cd "$tmp"; PORT=4578 HOST=127.0.0.1 RAZORPAY_KEY_ID=fake RAZORPAY_KEY_SECRET=fake exec node --import "$root/tests/mock-gateway.mjs" "$root/dist/server/entry.mjs") &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$tmp"' EXIT
sleep 1
kill -0 "$pid"
node tests/registration.mjs
