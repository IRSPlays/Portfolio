#!/usr/bin/env bash
# Checks /letter stays out of search: headers, page metadata, robots.txt. Usage: BASE=http://localhost:3000 bash headers.sh
set -u
BASE="${BASE:-http://localhost:3000}"
fails=0
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails+1)); fi; }
h_page=$(curl -sS -D - -o /tmp/letter-page.html "$BASE/letter" | tr -d '\r')
h_api=$(curl -sS -D - -o /dev/null "$BASE/letter/api/letters" | tr -d '\r')
robots=$(curl -sS "$BASE/robots.txt")
check "/letter x-robots-tag noindex" 'grep -qi "^x-robots-tag: noindex, nofollow, noarchive, nosnippet, noimageindex" <<<"$h_page"'
check "/letter referrer-policy" 'grep -qi "^referrer-policy: no-referrer" <<<"$h_page"'
check "api x-robots-tag noindex" 'grep -qi "^x-robots-tag: noindex" <<<"$h_api"'
check "api 401 when signed out" 'grep -q "^HTTP/[0-9.]* 401" <<<"$h_api"'
check "api cache-control private, no-store" 'grep -qi "^cache-control: private, no-store" <<<"$h_api"'
check "robots.txt does not mention letter" '! grep -qi letter <<<"$robots"'
check "page meta robots noindex" 'grep -q "<meta name=\"robots\" content=\"noindex, nofollow, nocache\"" /tmp/letter-page.html'
check "page has no og: tags" '! grep -q "property=\"og:" /tmp/letter-page.html'
check "page has no canonical" '! grep -q "rel=\"canonical\"" /tmp/letter-page.html'
check "page has no twitter tags" '! grep -q "name=\"twitter:" /tmp/letter-page.html'
echo "$fails failed"; exit $fails
