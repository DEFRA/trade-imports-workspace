#!/usr/bin/env python3
"""Split file-review placeholders into two repo groups. Flag merge-only files."""
import json
import subprocess
from pathlib import Path

root = Path("workareas/reviews/EUDPA-808")
meta = json.loads((root / ".review-meta.json").read_text())
prs = {p["repo"]: p for p in meta["prs"]}

JAVA = {
    "trade-imports-address-book",
    "trade-imports-animals-backend",
    "trade-imports-dynamics-gateway",
    "trade-imports-ins-backend",
    "trade-imports-plants-backend",
    "trade-imports-reference-data",
}
NODE = {
    "trade-imports-animals-frontend",
    "trade-imports-ins-administration",
    "trade-imports-ins-frontend",
    "trade-imports-plants-frontend",
    "trade-imports-workspace",
}

rows_a = []
rows_b = []
for p in (root / "file-reviews").rglob("*.review.json"):
    if p.name.startswith("_"):
        continue
    data = json.loads(p.read_text())
    repo, file, pr, commit = data["repo"], data["file"], str(data.get("pr") or ""), data.get("commit") or ""
    line = f"{repo}|{pr}|{commit}|{file}"
    if repo in JAVA:
        rows_a.append(line)
    elif repo in NODE:
        rows_b.append(line)
    # empty-diff repos skipped

rows_a.sort()
rows_b.sort()
(root / ".file-batch-a.tsv").write_text("\n".join(rows_a) + ("\n" if rows_a else ""))
(root / ".file-batch-b.tsv").write_text("\n".join(rows_b) + ("\n" if rows_b else ""))
print(f"a={len(rows_a)} java  b={len(rows_b)} node+workspace")
