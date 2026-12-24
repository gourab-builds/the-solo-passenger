#!/usr/bin/env bash
set -euo pipefail
set +x
cd "$(dirname "$0")/.."
[[ -t 0 ]] || { echo "Run this in an interactive terminal."; exit 1; }
read -r -p "Google Apps Script web app URL (/exec): " URL
read -r -s -p "Same private CONTACT_SECRET from Apps Script properties: " SECRET; printf '\n'
[[ "$URL" =~ ^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$ && "$SECRET" =~ ^[a-f0-9]{64}$ ]] || { echo "Invalid URL or secret format; nothing uploaded."; exit 1; }
CLI=(npx --yes wrangler@4)
printf '%s\n' "$URL" "$SECRET" | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{const [url,secret]=s.trim().split("\n");process.stdout.write(JSON.stringify({CONTACT_GOOGLE_SCRIPT_URL:url,CONTACT_GOOGLE_SCRIPT_SECRET:secret}));})' |
 WRANGLER_HIDE_BANNER=true "${CLI[@]}" pages secret bulk --project-name the-solo-passenger
unset URL SECRET
echo "Google email credentials saved as Cloudflare runtime secrets."
