"""Research-only preflight. Run from pinned main or an extracted Pages tree."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import unicodedata

HERE = Path(__file__).resolve().parent
c = json.loads((HERE / "taiping-display-candidate.json").read_text())
e = c["historicalEvidence"]
assert len(sys.argv) <= 2
pdf = Path(sys.argv[1]) if len(sys.argv) == 2 else HERE / e["localPageExtract"]
digest = e["originalSha256"] if len(sys.argv) == 2 else e["pageExtractSha256"]
page = str(e["pdfPhysicalPage"] if len(sys.argv) == 2 else 1)
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == digest
txt = subprocess.check_output(["pdftotext", "-f", page, "-l", page, "-layout", str(pdf), "-"]).decode()
txt = re.sub(r"\s+", "", unicodedata.normalize("NFKC", txt))
assert "太平鄉則分別於65年3月1日、82年11月1日及85年8月1日改制為縣轄市" in txt
doc = json.loads(Path(c["rawFile"]).read_text())
assert doc["date"] == c["date"] < c["cityStatusEffective"] and doc["ballot"] == c["ballot"]
d, = [x for x in doc["districts"] if x["code"] == c["districtCode"]]
t, = [x for x in d["towns"] if x["code"] == c["sourceCode"]]
assert t["town"] == c["expectedRawAndDisplay"]
assert {k: t[k] for k in c["unchangedStatistics"]} == c["unchangedStatistics"]
assert t["votes"] == c["unchangedCandidateVotes"]
assert sum(v["votes"] for v in t["votes"]) == t["valid_votes"]
for k in c["unchangedStatistics"]:
    assert sum(x[k] for x in d["towns"]) == d[k]
for v in d["candidates"]:
    assert sum(next(y["votes"] for y in x["votes"] if y["number"] == v["number"]) for x in d["towns"]) == v["votes"]
adapter = Path(c["adapterFile"]).read_text()
line, = [line for line in adapter.splitlines() if "const aliases=" in line]
assert c["sourceCode"] not in line, "Alias exists or baseline changed: inspect, do not import."
assert "townName=t=>aliases[t.code]||t.town" in adapter
assert "source_town_name:t.town" in adapter
assert "const town=n(townName(t))" in adapter
print("Verified one display-only proposal, 7 protected vote cells, 4 statistics, four district rollups and 7 candidate rollups.")
