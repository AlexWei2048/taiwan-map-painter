#!/usr/bin/env python3
"""Read-only source replay for #660; writes only an optional new local crop."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.request import urlopen
from PIL import Image

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--original", type=Path, help="Use an already obtained first-page JPEG instead of downloading")
p.add_argument("--crop", type=Path, help="Optional new local path for the article review crop")
ns = p.parse_args()
here = Path(__file__).resolve().parent
evidence = json.loads((here / "evidence.json").read_text(encoding="utf-8"))
source = evidence["sources"]["cna"]
if ns.original:
    content = ns.original.read_bytes()
else:
    with urlopen(source["url"], timeout=30) as response:
        content = response.read(8_000_001)
digest = hashlib.sha256(content).hexdigest()
if digest != source["sha256"]:
    raise SystemExit(f"Not the fixed first-page bytes: {digest}")
image = Image.open(io.BytesIO(content))
if image.format != "JPEG" or list(image.size) != source["dimensions"]:
    raise SystemExit("Wrong page format or size")
with tempfile.TemporaryDirectory() as tmp:
    original = Path(tmp) / "original.jpg"
    original.write_bytes(content)
    subprocess.run([sys.executable, str(here / "verify.py"), str(original)], check=True, stdout=subprocess.DEVNULL)
selection = image.crop(tuple(source["cropPixelBox"]))
if ns.crop:
    with ns.crop.open("xb") as target:
        selection.save(target, "PNG")
print(json.dumps({
    "contestId": evidence["contestId"], "taskIds": evidence["taskIds"],
    "sourceUrl": source["url"], "sourceSha256": digest, "bytes": len(content),
    "imageSize": list(image.size), "reviewCropBox": source["cropPixelBox"],
    "renderedPixelSha256": hashlib.sha256(selection.tobytes()).hexdigest(),
    "pressReported": {
        "candidateVotes": {r["name"]: r["votes"] for r in evidence["candidateReturns"]["rows"]},
        "electorate": evidence["partialTurnout"]["electorate"],
        "ballots": evidence["partialTurnout"]["ballots"],
        "reportedTurnoutPercent": evidence["partialTurnout"]["reportedTurnoutPercent"],
    },
    "formalReturnRecovered": False, "validVotes": None, "invalidVotes": None,
}, ensure_ascii=False, indent=2, sort_keys=True))
