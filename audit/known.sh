#!/usr/bin/env bash
# What earlier runs of this mode have published: findings by their markers and the last journal entry.
# Lists issues by label and not by search: the search index is updated with a delay.
# Usage: known.sh live|training. Needs GH_TOKEN and GH_REPO.
set -euo pipefail
mode=$1

issues=$(gh issue list --label audit --state all --limit 1000 --json number,state,title,body,labels)
journal=$(jq -r 'map(select(.title == "Аудит: журнал")) | min_by(.number) | .number // empty' <<< "$issues")
last_key=
if [ -n "$journal" ]; then
  # Anyone can comment in a public repository, so only the entries of the workflow count.
  last_key=$(gh api --paginate "repos/$GH_REPO/issues/$journal/comments?per_page=100" --jq '
    .[] | select(.user.login == "github-actions[bot]") | .body
    | capture("<!-- audit-result: (?<key>[^\n]*?) -->") | .key' |
    awk -v mode="$mode" '$1 == mode { key = $0 } END { print key }')
fi

jq --arg mode "$mode" --arg journal "$journal" --arg last_key "$last_key" '{
  journal: (if $journal == "" then null else ($journal | tonumber) end),
  last_key: $last_key,
  findings: [.[]
    # A training finding must not hide a real one with the same id, and the other way round.
    | select((.labels | any(.name == "training")) == ($mode == "training"))
    | . as $issue
    | (.body // "" | [scan("<!-- audit-finding: ([a-z0-9-]+) -->")] | .[][0])
    | {id: ., number: $issue.number, state: $issue.state, title: $issue.title}]
}' <<< "$issues"
