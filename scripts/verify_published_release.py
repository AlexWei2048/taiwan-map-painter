#!/usr/bin/env python3
"""Verify the deployed bytes of the exact candidate, not just HTTP 200."""
import concurrent.futures as futures
import hashlib
import pathlib
import subprocess
import time
import urllib.parse
import urllib.request

ROOT = "https://alexwei2048.github.io/taiwan-map-painter/"
# Explicitly list runtime data kept outside assets/. Do not include research archives.
PUBLIC_RUNTIME_SOURCE_JSON = {
    "sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json",
    "sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json",
}
ALWAYS = PUBLIC_RUNTIME_SOURCE_JSON | {"index.html", "app.js", "assets/village-elections/manifest.json",
          "assets/village-geography.json", "reports/village-completeness.json",
          "reports/data-completeness.matrix.json", "assets/history-2026-availability.json"}

def git(*args):
    return subprocess.check_output(["git", *args])

def public(path):
    if path in PUBLIC_RUNTIME_SOURCE_JSON:
        return True
    p = pathlib.PurePosixPath(path)
    if len(p.parts) == 1 and p.suffix in {".html", ".js", ".css"}:
        return True
    if p.parts[0] == "assets":
        return p.suffix in {".json", ".js", ".css", ".svg", ".png", ".webp", ".jpg", ".jpeg", ".woff", ".woff2"}
    return p.parts[0] == "reports" and p.name in {
        "data-completeness.json", "data-completeness.matrix.json", "village-completeness.json",
        "village-evaluation.json", "village-backfill-queue.json", "village-by-election-queue.json",
        "by-election-completeness.json", "data-backfill-priority.json", "backfill-task-library.json"}

def verify(item, sha, attempt):
    path, expected = item
    url = ROOT + urllib.parse.quote(path, safe="/") + f"?release={sha}&attempt={attempt}"
    try:
        req = urllib.request.Request(url, headers={"Cache-Control":"no-cache", "User-Agent":"IslandPalette-release-verifier"})
        with urllib.request.urlopen(req, timeout=20) as response:
            actual = hashlib.sha256(response.read()).hexdigest()
        return None if actual == expected else (path, "sha256 mismatch")
    except Exception as exc:
        return (path, str(exc))

def main():
    sha = git("rev-parse", "HEAD").decode().strip()
    changed = git("diff", "--name-only", "--diff-filter=ACMRT", "-z", "HEAD^1", "HEAD")
    names = ALWAYS | {p.decode("utf-8") for p in changed.split(b"\0") if p and public(p.decode("utf-8"))}
    pending = {name: hashlib.sha256(pathlib.Path(name).read_bytes()).hexdigest() for name in sorted(names)}
    runtime_pins = {path: pending[path] for path in sorted(PUBLIC_RUNTIME_SOURCE_JSON)}
    deadline = time.monotonic() + 360
    attempt = 0
    while pending:
        attempt += 1
        with futures.ThreadPoolExecutor(max_workers=8) as pool:
            errors = list(pool.map(lambda item: verify(item, sha, attempt), pending.items()))
        errors = [e for e in errors if e is not None]
        pending = {name: pending[name] for name, _ in errors}
        print(f"{sha}: {len(names)-len(pending)}/{len(names)} exact public files matched", flush=True)
        if not pending:
            for path, digest in runtime_pins.items():
                print(f"Verified runtime source: {path} sha256={digest}", flush=True)
            return
        if time.monotonic() >= deadline:
            raise SystemExit("Published version not verified: "+repr(errors))
        time.sleep(12)

if __name__ == "__main__":
    main()
