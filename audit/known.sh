#!/usr/bin/env bash
# What earlier runs of this mode have published: findings by their markers and the last journal entry.
# Lists issues by label and not by search: the search index is updated with a delay.
# Anyone can comment in a public repository, so only the comments of the workflow are read:
# the agent gets this output and must not see the text of strangers.
# Usage: known.sh live|training. Needs GH_TOKEN and GH_REPO.
set -euo pipefail
mode=$1

bot_comments() {
  gh api --paginate "repos/$GH_REPO/issues/$1/comments?per_page=100" --jq '
    .[] | select(.user.login == "github-actions[bot]") | .body | @json' | jq -s .
}

issues=$(gh issue list --label audit --state all --limit 1000 --json number,state,title,body,labels,createdAt)
journal=$(jq -r '
  map(select(.title == "Аудит: журнал" or (.body // "" | contains("<!-- audit-journal -->"))))
  | min_by(.number) | .number // empty' <<< "$issues")
last_key=
if [ -n "$journal" ]; then
  last_key=$(bot_comments "$journal" | jq -r --arg mode "$mode" '
    [.[] | capture("<!-- audit-result: (?<key>[^\n]*?) -->") | .key | select(startswith($mode + " "))] | last // ""')
fi

findings=$(jq --arg mode "$mode" '[.[]
  # A training finding must not hide a real one with the same id, and the other way round.
  | select((.labels | any(.name == "training")) == ($mode == "training"))
  | . as $issue
  | (.body // "" | [scan("<!-- audit-finding: ([a-z0-9-]+) -->")[0]] | unique[])
  | {id: ., number: $issue.number, state: $issue.state, title: $issue.title,
     created_at: $issue.createdAt, body: $issue.body}]' <<< "$issues")
for number in $(jq -r 'map(.number) | unique[]' <<< "$findings"); do
  updates=$(bot_comments "$number")
  findings=$(jq --argjson number "$number" --argjson updates "$updates" '
    map(if .number == $number then .updates = $updates[-5:] else . end)' <<< "$findings")
done

jq -n --arg journal "$journal" --arg last_key "$last_key" --argjson findings "$findings" '{
  journal: (if $journal == "" then null else ($journal | tonumber) end),
  last_key: $last_key,
  findings: $findings
}'
