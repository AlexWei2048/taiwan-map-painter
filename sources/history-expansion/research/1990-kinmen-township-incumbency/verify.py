"""Check original snapshots, officeholder date ranges and the exact baseline fields."""
import hashlib, html, json, re, subprocess, sys
from datetime import date
from pathlib import Path

base = json.loads(Path(sys.argv[1]).read_text())
src = Path(sys.argv[2])
e = json.loads(Path(__file__).with_name("evidence.json").read_text())
assert base["regular"]["date"] == e["date"]
poll = date.fromisoformat(e["date"])
source_tokens = {
    "jincheng": {"鄭慶利": r"鄭慶利\s*台北師專\s*71\s*2\s*1\s*79\s*1\s*31", "徐文理": r"徐文理\s*醒吾商專\s*79\s*2\s*1"},
    "kinhu": {"陳雲軒": r"陳雲軒\s*陸軍專修班\s*75\s*2\s*1\s*79\s*1\s*31", "陳永財": r"陳永財\s*台北師專\s*79\s*2\s*1"},
    "kinsha": {"陳佳結": r"陳佳結\s*高農畢業\s*75\s*2\s*1\s*83\s*2\s*28"},
}
for key, source in e["sources"].items():
    f = src / (key + (".pdf" if key == "chronicle" else ".html"))
    raw = f.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == source["sha256"]
    if key == "chronicle":
        t = subprocess.check_output(["pdftotext", "-f", "106", "-l", "106", "-layout", str(f), "-"], text=True)
        assert re.search(r"【七十九年】.*?二十日.*?第五屆鄉鎮長", t, re.S)
    else:
        t = html.unescape(re.sub(r"<[^>]+>", " ", raw.decode("utf-8")))
        for name, pattern in source_tokens[key].items():
            assert re.search(pattern, t), (key, name)
assert len(e["rows"]) == 3
for row in e["rows"]:
    existing = [r for r in base["regular"]["winners"] if (r["district"],r["name"]) == (row["district"],row["name"])]
    assert len(existing) == 1 and existing[0]["incumbent"] is None
    assert date.fromisoformat(row["tenureHolderFrom"]) <= poll <= date.fromisoformat(row["tenureHolderTo"])
    assert row["incumbent"] == (row["name"] == row["officeholderOnPollDay"])
    if "winningCandidateTookOffice" in row:
        assert date.fromisoformat(row["winningCandidateTookOffice"]) > poll
print("PASS: four source hashes, five tenure rows, three new candidate incumbency values")
