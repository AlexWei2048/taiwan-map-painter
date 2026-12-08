"""Validate the four proposed inputs against the immutable #167 handoff CSV."""
import csv
import hashlib
import io
import json
import sys
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parent
packet = json.loads((root / "quota-input.json").read_text(encoding="utf-8"))
data = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(data).hexdigest() == packet["inputCsvSha256"]
rows = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))
assert len(rows) == len({(r["ballot"], r["party"], r["nomination_rank"]) for r in rows}) == 100
assert all(r["elected_at_initial_notice"] == "1" for r in rows)
assert all(int(r["printed_page"]) == int(r["pdf_page"]) + 46 for r in rows)
by_ballot = Counter(r["ballot"] for r in rows)
assert by_ballot == {"national": 80, "overseas": 20}
assert len(packet["groups"]) == 4
assert len({(r["ballot"], r["party"]) for r in rows}) == 4
q = Counter()
for g in packet["groups"]:
    ballot, party = g["ballot"], g["party"]
    group = [r for r in rows if r["ballot"] == ballot and r["party"] == party]
    seats = len(group)
    assert seats == g["initialElectedCount"] == g["existingSeatAllocation"]
    assert dict(Counter(r["pdf_page"] for r in group)) == g["pdfPageCounts"]
    assert sum(r["gender_in_elected_notice"] == "女" for r in group) == g["womenInitiallyElected"]
    quota = 0 if seats < 5 else max(1, seats // 10)
    assert quota == g["womenReservedSeatsDerived"]
    q[ballot] += quota
assert q == {"national": 8, "overseas": 2}
assert packet["separateQuotaAnnouncementLocated"] is False
print("Four original inputs match 100 announcements; derived minimums 8 + 2.")
