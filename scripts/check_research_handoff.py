#!/usr/bin/env python3
"""Fail closed: a research handoff cannot modify production paths."""
import pathlib
import subprocess
import sys

def allowed(path):
    return path.startswith("sources/history-expansion/research/") or path.startswith("reports/research-handoffs/")

def main():
    base, head = sys.argv[1:]
    raw = subprocess.check_output(["git", "diff", "--name-only", "--no-renames", "-z", base+"..."+head])
    paths = [p.decode("utf-8") for p in raw.split(b"\0") if p]
    bad = [p for p in paths if not allowed(p)]
    if not paths or bad:
        raise SystemExit("Research-only handoff rejected: "+repr(bad or paths))
    for name in paths:
        p = pathlib.Path(name)
        if p.suffix == ".py" and p.is_file():
            compile(p.read_bytes(), name, "exec")
    print(f"Validated research-only scope: {len(paths)} changed paths; not production acceptance.")

if __name__ == "__main__":
    main()
