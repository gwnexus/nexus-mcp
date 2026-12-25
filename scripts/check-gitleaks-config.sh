#!/usr/bin/env bash
# scripts/check-gitleaks-config.sh — Regression check for .gitleaks.toml
#
# Runs gitleaks with the repo config against a fixture holding a synthetic
# GitHub PAT and a synthetic Nexus token in a Bearer header, and expects each
# to be found by its rule. Guards against a config that silently drops the
# built-in ruleset (missing [extend] useDefault = true) or the own rule.
# The tokens are assembled at runtime so no fixture with a secret pattern is
# ever committed.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir "$TMP/src"
printf 'token = "%s%s"\n' 'ghp_' 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dF3gH5' > "$TMP/src/github.txt"
printf 'Authorization: Bearer %s%s\n' 'nxs_pat_' 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dF3gH5kL7mN9pQ' > "$TMP/src/nexus.txt"

gitleaks detect --no-git --no-banner --redact --exit-code 0 \
  --config "$ROOT/.gitleaks.toml" --source "$TMP/src" \
  --report-format json --report-path "$TMP/report.json"

RULES="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).map((f) => f.RuleID).join("\n"))' "$TMP/report.json")"

for rule in github-pat nexus-token; do
  if ! grep -qx "$rule" <<< "$RULES"; then
    echo "!! gitleaks config check failed: rule $rule did not find its synthetic token"
    exit 1
  fi
done
echo "gitleaks config check passed (github-pat, nexus-token)."
