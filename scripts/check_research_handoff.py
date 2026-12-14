#!/usr/bin/env python3
"""Fail closed: a research handoff cannot modify production paths."""
import pathlib
import subprocess
import sys
import json
from collaboration_v2 import validate

def allowed(path):
    return path.startswith("sources/history-expansion/research/") or path.startswith("reports/research-handoffs/")

def main():
    base, head = sys.argv[1:]
    raw = subprocess.check_output(["git", "diff", "--name-only", "--no-renames", "-z", base+".."+head])
    paths = [p.decode("utf-8") for p in raw.split(b"\0") if p]
    bad = [p for p in paths if not allowed(p)]
    if not paths or bad:
        raise SystemExit("Research-only handoff rejected: "+repr(bad or paths))
    for name in paths:
        p = pathlib.Path(name)
        if p.suffix == ".py" and p.is_file():
            compile(p.read_bytes(), name, "exec")
    root = pathlib.Path.cwd().resolve()
    manifests = set()
    legacy = []
    for name in paths:
        p = pathlib.Path(name)
        if not name.startswith("sources/history-expansion/research/"):
            continue
        for folder in p.parents:
            if str(folder) == "sources/history-expansion/research":
                break
            manifest = folder / "research-package.json"
            if manifest.is_file():
                if not manifest.resolve().is_relative_to(root):
                    raise SystemExit("Manifest outside checkout")
                manifests.add(manifest)
                break
        else:
            legacy.append(name)
    for manifest in sorted(manifests):
        meta = json.loads(manifest.read_text(encoding="utf-8"))
        if meta.get("status","ready") == "ready":
            validate(manifest.parent)
        elif meta["status"] not in {"researching","needs_revision","blocked"}:
            raise SystemExit("Invalid package status: "+str(manifest))
        else:
            print("Draft bundle, not ready:", manifest)
    print(f"Validated research-only scope: {len(paths)} changed paths; {len(manifests)} v2 manifests; not production acceptance.")
    if not manifests:
        print("Legacy handoff: v2 format not detected; manual acceptance still required.")

if __name__ == "__main__":
    main()
