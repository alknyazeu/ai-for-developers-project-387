# Lighthouse reports of all pages (jq -s) -> the summary that the agent gets.
# Arguments: mode, app_url, sha, run_url, up ("true" if the application answered), expected (number of pages).
def example: (if type == "object" then .node.selector? // .url? // .source.url? // null else null end) | if type == "string" then .[:200] else null end;

map(select((.runtimeError.code // "NO_ERROR") == "NO_ERROR" and .categories != null)) as $ok
| ($ok | map(
    . as $r
    | (.finalDisplayedUrl // .requestedUrl) as $url
    | [.categories | to_entries[] | .key as $category | .value.auditRefs[] | {id, weight, category: $category}]
    | map(. as $ref | $r.audits[.id] as $a
        # 0.9 is the limit from which Lighthouse itself shows an audit as passed.
        | select($a.score != null and $a.score < 0.9)
        | {id, category, weight, title: $a.title,
           page: {url: $url, score: $a.score, value: ($a.displayValue // null),
                  elements: ($a.details.items // [] | length),
                  examples: ([$a.details.items[]? | example | select(. != null)][:3])}})
  ) | add // []) as $failed
| ($failed | group_by(.id) | map({
    id: .[0].id, title: .[0].title, category: .[0].category,
    affects_score: (map(.weight) | max > 0), pages: map(.page) | unique_by(.url)})) as $audits
| ($audits | map(select(.affects_score) | del(.affects_score))) as $findings
| (if ($ok | length) == 0 then "no_data"
   elif ($findings | length) > 0 then "findings"
   # A page without a report may have problems, so this is not "no findings".
   elif ($ok | length) < ($expected | tonumber) then "no_data"
   else "no_findings" end) as $status
| {
    mode: $mode,
    status: $status,
    reason: (if $up != "true" then "the application did not answer"
             elif ($ok | length) < ($expected | tonumber) then "Lighthouse gave reports for \($ok | length) of \($expected) pages"
             else null end),
    app_url: $app_url, main_sha: $sha, run_url: $run_url,
    scores: ($ok | map({url: (.finalDisplayedUrl // .requestedUrl)} + (.categories | map_values(.score)))),
    findings: $findings,
    # They do not lower any score, so they are not findings.
    hints: ($audits | map(select(.affects_score | not) | {id, title, value: .pages[0].value})),
    # Scores change a little on every run, so they are not a part of the key.
    result_key: ([$mode, $status, ($findings | map(.id) | sort | join(","))] | map(select(. != "")) | join(" "))
  }
