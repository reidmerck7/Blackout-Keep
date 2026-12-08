#!/usr/bin/env bash
# Session start summary (keeps thread startup small): main's build, unmerged review branches, newest changelog entry.
# Run from the repo root. Needs `gh` (cloud sessions) for the branch check; falls back to git otherwise.
REPO=reidmerck7/Blackout-Keep
echo "main: $(git log -1 --format='%h %s' origin/main 2>/dev/null | cut -c1-90)"
echo "build on this checkout: $(grep -o 'Build [0-9.]*' src/ui/shell.html)"
echo "review branches built on current main and not merged (ask Reid: merge or continue?):"
stale=0
if command -v gh >/dev/null; then
  for b in $(gh api "repos/$REPO/branches?per_page=100" --jq '.[].name' | grep '^review/'); do
    r=$(gh api "repos/$REPO/compare/main...$b" --jq '"\(.ahead_by) \(.behind_by) \(.commits[-1].commit.committer.date[:10] // "")"' 2>/dev/null)
    set -- $r
    if [ "${1:-0}" -gt 0 ] && [ "$2" = 0 ]; then echo "  $b  +$1, last $3"; elif [ "${1:-0}" -gt 0 ]; then stale=$((stale+1)); fi
  done
  echo "  ($stale older review branches are behind main: superseded or rebased, ignore unless STATUS names one)"
else
  git branch -r --no-merged origin/main | grep review/ | sed 's/^/  /'
fi
echo "newest changelog entry:"
awk '/^## /{n++} n==1' docs/CHANGELOG.md | head -12
