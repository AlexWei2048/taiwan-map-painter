#!/usr/bin/env bash
set -euo pipefail
case "${GITHUB_REF_NAME:-}" in release/*) ;; *) echo "Refusing any automated write outside release/*" >&2; exit 1;; esac
test "${GITHUB_REF_TYPE:-}" = branch
git fetch origin main
git merge-base --is-ancestor origin/main HEAD
git push origin "HEAD:refs/heads/$GITHUB_REF_NAME"
