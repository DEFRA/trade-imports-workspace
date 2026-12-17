#!/usr/bin/env bash
set -euo pipefail
REVIEW=workareas/reviews/EUDPA-808
RAW=$REVIEW/.raw
mkdir -p "$REVIEW/.prs" "$REVIEW/.diffs"
while read -r repo num; do
  echo "=== $repo #$num ==="
  gh pr view "$num" --repo "DEFRA/$repo" --json files,mergedAt,mergeCommit,headRefOid,number,title,url,additions,deletions,headRefName,baseRefName > "$RAW/${repo}.json"
  gh api "repos/DEFRA/$repo/pulls/$num/files" --paginate --slurp > "$REVIEW/.prs/${repo}-${num}.json"
  gh pr diff "$num" --repo "DEFRA/$repo" > "$REVIEW/.diffs/${repo}.diff"
  echo "  files=$(jq 'if type==\"array\" and (.[0]|type)==\"array\" then .[0]|length else length end' "$REVIEW/.prs/${repo}-${num}.json")"
done <<'EOF'
trade-imports-address-book 42
trade-imports-animals-backend 161
trade-imports-animals-frontend 539
trade-imports-dynamics-gateway 48
trade-imports-ins-administration 10
trade-imports-ins-backend 49
trade-imports-ins-frontend 135
trade-imports-ins-tests 184
trade-imports-plants-backend 34
trade-imports-plants-frontend 191
trade-imports-reference-data 57
trade-imports-routing-proxy 18
trade-imports-workspace 406
EOF
echo DONE
