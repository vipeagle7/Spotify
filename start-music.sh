#!/bin/bash
set -u
cd "$HOME/workspace/projects/music-spotify"
curl -s -m 2 http://127.0.0.1:2010/healthz >/dev/null || { setsid bun index.ts > server.log 2>&1 < /dev/null & sleep 4; }
setsid ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -p 443 -o "ProxyCommand=socat - PROXY:hatch-egress-proxy:%h:%p,proxyport=3128" -R0:127.0.0.1:2010 a.pinggy.io > tunnel-pinggy.log 2>&1 < /dev/null &
for i in $(seq 1 25); do URL=$(grep -aoE "https://[a-z0-9.-]+\.pinggy(-free)?\.link" tunnel-pinggy.log 2>/dev/null | head -1); [ -n "${URL:-}" ] && break; sleep 2; done
echo "LINK: ${URL:-FAILED}"
[ -n "${URL:-}" ] && curl -s -m 15 "$URL/healthz"; echo
