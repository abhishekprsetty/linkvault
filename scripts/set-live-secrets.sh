#!/usr/bin/env bash
# Sets the two values the live app needs, without printing either of them:
#  1. the project's public anon key, on Vercel (the browser uses it; row-level security protects the data)
#  2. your Groq key, as a Supabase function secret (used only by the enrich function)
# Usage: scripts/set-live-secrets.sh <supabase-project-ref> <path-to-groq-key-file>
set -euo pipefail
ref="$1"
groq_key_file="$2"

supabase projects api-keys --project-ref "$ref" -o json \
  | python3 -c "import json,sys; print(next(k['api_key'] for k in json.load(sys.stdin) if k['name']=='anon'), end='')" \
  | vercel env add VITE_SUPABASE_ANON_KEY production

supabase secrets set --project-ref "$ref" LLM_API_KEY="$(tr -d '[:space:]' < "$groq_key_file")"
echo "Done: VITE_SUPABASE_ANON_KEY set on Vercel, LLM_API_KEY set on Supabase."
