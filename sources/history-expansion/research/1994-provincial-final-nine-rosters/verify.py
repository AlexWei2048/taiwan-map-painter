"""Check exact legal district + ballot keys; don't conflate a blank party cell with 無."""
import csv
from collections import Counter
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parents[3]
prefix = "provincial-council:1994:regional:"
source_rows = json.loads((here / "sources.json").read_text())["sources"]
sources = {s["key"]: s for s in source_rows}
scope = {prefix + s["districtCode"] for s in source_rows}
v = json.loads((here / "variants.json").read_text())
def candidate_id(code, n):
    return f"{prefix}{code}:{n}"
variants = {candidate_id(x["districtCode"], x["number"]): x for x in v["nameVariants"]}
a = json.loads((root / "assets/history-provincial-council-1994.json").read_text())
overlay = json.loads((root / "assets/history-provincial-council-1994-adjudications.json").read_text())
candidates = [c for c in a["candidacies"] if c["contest_id"] in scope]
bykey = {c["candidacy_id"]: c for c in candidates}
assert len(bykey) == len(candidates) == 101
seen = set()
count = Counter()
with (here / "roster.csv").open(newline="") as f:
    for r in csv.DictReader(f):
        source = sources[r["source_key"]]
        assert source["districtCode"] == r["district_code"]
        cid = candidate_id(r["district_code"], r["number"])
        assert cid not in seen
        seen.add(cid)
        count["source:" + source["key"]] += 1
        c = bykey[cid]
        if cid in variants:
            vv = variants[cid]
            assert r["name_printed"] == vv["bulletin"]
            assert c["candidate_name"] in (vv["current"], vv["bulletin"])
            count["catalogued_name_variant"] += 1
        else:
            assert r["name_printed"] == c["candidate_name"], (cid, r, c)
        if r["gender_printed"] != c["gender"]:
            expected, = [row for row in v["existingOverlay"] if candidate_id(row["districtCode"],row["number"]) == cid]
            assert (expected["raw"], expected["published"]) == (c["gender"], r["gender_printed"])
            adj, = [x for x in overlay["decisions"] if x["id"] == cid and x["field"] == "gender"]
            assert (adj["oldValue"], adj["newValue"], adj["sha256"]) == (c["gender"], r["gender_printed"], source["sha256"])
        p = r["recommended_party_printed"]
        if p == "無":
            assert c["party_name"] in ("无党籍","無黨籍","無")
            count["no"] += 1
        elif p == "":
            count["blank"] += 1
        else:
            assert p == c["party_name"], (cid, p, c["party_name"])
            count["printed_party"] += 1
assert seen == set(bykey)
assert all(count["source:" + k] == s["candidates"] for k,s in sources.items())
assert (count["catalogued_name_variant"],count["printed_party"],count["no"],count["blank"]) == (4,71,4,26)
print("101 one-to-one ballot keys in 9 contests; 4 recorded name variants, 71 matching named recommendations, 4 explicit 無 and 26 blanks.")
with (here / "taipei-elected.csv").open(newline="") as f:
    winners = list(csv.DictReader(f))
keys = {candidate_id("01|001", r["number_matched_to_registration"]) for r in winners}
assert len(winners) == len(keys) == 12
assert keys == {k for k,c in bykey.items() if c["contest_id"] == prefix+"01|001" and c["elected_official"]}
for r in winners:
    cid = candidate_id("01|001", r["number_matched_to_registration"])
    c = bykey[cid]
    assert variants.get(cid, {"bulletin":c["candidate_name"]})["bulletin"] == r["name_printed"]
    assert int(r["votes_printed"]) == c["votes"], (cid,r,c)
print("Printed Taipei County winners: 12 identities and votes independently reconciled.")
