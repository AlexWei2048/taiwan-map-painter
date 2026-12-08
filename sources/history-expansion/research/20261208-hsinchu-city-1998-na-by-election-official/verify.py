"""Check transcription, arithmetic, and exact new evidence against pinned latest main."""
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("staging", type=Path, help="National assembly by-election staging JSON from latest main")
p.add_argument("original", type=Path, help="Official PDF as linked in evidence.json")
a = p.parse_args()
d = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
raw = a.original.read_bytes()
assert len(raw) == d["primarySource"]["bytes"]
assert hashlib.sha256(raw).hexdigest() == d["primarySource"]["sha256"]

def page(n):
    s = subprocess.check_output(["pdftotext", "-f", str(n), "-l", str(n), "-layout", str(a.original), "-"]).decode()
    return re.sub(r"\s+", "", s)

overview, approval = page(1), page(4)
assert all(s in overview for s in ["87年4月25日", "選舉人數：二三四、五八九人", "投票人數：三五、二四Ｏ人",
    "候選人數：二人", "當選人數：二人", "李榮勝：二二、三六三票", "魏秀珍：一二、一六二票"])
assert all(s in approval for s in ["補選應選名額二人", "依法應由李榮勝、魏秀珍二人當選", "87）年5月2日"])
votes = [r["votes"] for r in d["candidates"]]
stats = d["directStatistics"]
assert len(votes) == d["candidateCount"] == d["seats"] == d["winnerCount"]
assert sum(votes) == d["calculatedStatistics"]["valid_votes"]["value"]
assert stats["ballots_cast"] - sum(votes) == d["calculatedStatistics"]["invalid_votes"]["value"]
assert stats["registered_voters"] >= stats["ballots_cast"]
assert all(v >= d["minimumVotesToWin"] for v in votes)
assert (Decimal(100) * stats["ballots_cast"] / stats["registered_voters"]).quantize(Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal("15.02")
r, = [r for r in json.loads(a.staging.read_text(encoding="utf-8"))["records"] if r["date"] == d["date"] and r["county"] == d["county"]]
assert not any("e55806e9" in u for u in r["sources"]), "Official source has already been integrated"
assert r["verification"] == "candidate-registration-primary; returns-secondary"
assert {c["name"]: (c["votes"], c["elected"]) for c in r["candidates"]} == {c["name"]: (c["votes"], c["elected"]) for c in d["candidates"]}
assert r["statistics"] == dict(registered_voters=234589, ballots_cast=35240, valid_votes=34525, invalid_votes=715)
print("PASS: original bytes and 2 official pages checked; 2 candidate rows and district totals reconcile with staging.")
