import csv
import hashlib
import json
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[3]
e = json.loads((here / "evidence.json").read_text(encoding="utf-8"))
for arg in sys.argv[1:]:
    source_id, path = arg.split("=", maxsplit=1)
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == e["sources"][source_id]["sha256"]
s = json.loads((repo / e["comparison"]["staging"]).read_text(encoding="utf-8"))
with (here / "yearbook-observations.csv").open(encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 3 and {r["source_id"] for r in rows} == set(e["sources"])
core = ["registered_voters", "ballots_cast", "valid_votes", "invalid_votes"]
diffs = []
for r in rows:
    assert r["date"] == e["date"] == s["date"]
    c = next(c for c in s["contests"] if c["county"] == r["county"] and c["district"] == r["district"])
    a,b,v,i = (int(r[k]) for k in core)
    assert a >= b + int(r["issued_not_cast"] or 0) and b == v + i
    assert f"{100*b/a:.2f}" == r["turnout_pct_as_printed"]
    assert len(c["candidates"]) == int(r["candidates"])
    assert sum(x["elected_as_listed"] for x in c["candidates"]) == int(r["elected"])
    assert c["sourceSeats"] == int(r["elected"])
    assert f"{100*int(r['elected'])/int(r['candidates']):.2f}" == r["elected_rate_as_printed"]
    for key in ["candidates","elected"]:
        female = r[key+"_female_as_printed"]
        assert int(r[key]) == int(r[key+"_male"]) + (0 if female == "-" else int(female))
    assert sum(x["votes"] for x in c["candidates"]) == c["statistics"]["valid_votes"]
    for k in core:
        new, old = int(r[k]), c["statistics"][k]
        if new != old:
            diffs.append({"county":r["county"], "field":k, "yearbook":new, "staging":old,"difference":new-old})
assert diffs == e["comparison"]["conflicts"]
assert len(diffs) == e["comparison"]["fieldsInConflict"]
assert len(rows)*len(core)-len(diffs) == e["comparison"]["matchingCoreFields"]
print("PASS: 3 county rows; 10 core field matches; 2 Tainan differences retained")
