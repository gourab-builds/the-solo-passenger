#!/usr/bin/env bash
# No secret values are echoed, saved to disk, or kept in shell history.
set -euo pipefail
set +x
cd "$(dirname "$0")/.."
if [[ ! -t 0 ]]; then echo "Run this script in your own interactive terminal."; exit 1; fi
printf '%s\n' "The Solo Passenger | secure contact setup" "Paste each value when prompted. Secret input stays invisible."
read -r -p "Turnstile SITE KEY (public): " SITE_KEY
read -r -s -p "Turnstile NEW SECRET KEY: " TURNSTILE_SECRET; printf '\n'
read -r -s -p "Supabase SECRET KEY (sb_secret_): " SUPABASE_SECRET; printf '\n'
read -r -s -p "Brevo API KEY (Enter to skip for now): " BREVO_API_KEY; printf '\n'
[[ "$SITE_KEY" == 0x* && "$TURNSTILE_SECRET" == 0x* && "$SUPABASE_SECRET" == sb_secret_* ]] || { echo "One or more credentials don't match their expected format; nothing was uploaded."; exit 1; }
CLI=(npx --yes wrangler@4)
printf '%s\n' "$SITE_KEY" "$TURNSTILE_SECRET" "$SUPABASE_SECRET" "$BREVO_API_KEY" |
 node -e 'let x="";process.stdin.setEncoding("utf8");process.stdin.on("data",d=>x+=d);process.stdin.on("end",()=>{const a=x.split("\n");if(a.length<4)process.exit(1);const v=Object.fromEntries(["TURNSTILE_SITE_KEY","TURNSTILE_SECRET","CONTACT_SUPABASE_SECRET"].map((k,i)=>[k,a[i].trim()]));if(a[3].trim())v.BREVO_API_KEY=a[3].trim();process.stdout.write(JSON.stringify(v));})' |
 WRANGLER_HIDE_BANNER=true "${CLI[@]}" pages secret bulk --project-name the-solo-passenger
unset SITE_KEY TURNSTILE_SECRET SUPABASE_SECRET BREVO_API_KEY
printf '%s\n' "Done. Your credentials are in Cloudflare production settings, not in website source."
