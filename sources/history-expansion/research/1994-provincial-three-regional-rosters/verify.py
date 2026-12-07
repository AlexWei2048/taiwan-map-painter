"""Verify exact keys and field scope against the selected repository base."""
import csv
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parents[3]
prefix = "provincial-council:1994:regional:"
e = json.loads((here / "sources.json").read_text())
meta = {s["key"]: s for s in e["sources"]}
a = json.loads((root / "assets/history-provincial-council-1994.json").read_text())
overlay = json.loads((root / "assets/history-provincial-council-1994-adjudications.json").read_text())
candidates = {x["candidacy_id"]: x for x in a["candidacies"]}
gender_overlay = {x["id"]: x for x in overlay["decisions"] if x["field"] == "gender"}
with (here / "roster.csv").open(newline="") as f:
    observed = list(csv.DictReader(f))
assert len(observed) == 20
keys, raw_gender_conflicts, blank_party = set(), [], []
for r in observed:
    assert meta[r["source_key"]]["districtCode"] == r["district_code"]
    k = f'{prefix}{r["district_code"]}:{r["number"]}'
    assert k not in keys
    keys.add(k)
    c = candidates[k]
    assert c["candidate_name"] == r["name_printed"]
    if c["gender"] != r["gender_printed"]:
        g = gender_overlay[k]
        assert (g["oldValue"], g["newValue"]) == (c["gender"], r["gender_printed"])
        assert g["sha256"] == meta[r["source_key"]]["sha256"]
        raw_gender_conflicts.append(r["name_printed"])
    if r["recommended_party_printed"]:
        assert r["recommended_party_printed"] == c["party_name"]
    else:
        blank_party.append((r["name_printed"], c["party_name"]))
assert keys == {k for k in candidates if k.rsplit(":", 1)[0] in {prefix+s["districtCode"] for s in meta.values()}}
assert raw_gender_conflicts in (["鄭錦絨"], [])
assert len(blank_party) == 8
assert [name for name, party in blank_party if party not in ("无党籍", "無黨籍", "無", "")] == ["吳仲基"]
print("Three regional rosters: 20 exact unique name/number matches, 20 genders after existing overlay, 12 explicit party matches.")
print("Eight original blank party cells, including Wu Zhongji; none maps automatically to an affiliation.")
