#!/usr/bin/env python3
"""Screen printed zeros against production votes and SVG reference identities; not a promotion."""
import collections
import hashlib
import json
import math
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1])

def read(name, sha):
    b = (root / name).read_bytes()
    assert hashlib.sha256(b).hexdigest() == sha, name
    return json.loads(b)

candidate = read("candidate.json", "a46b28ab5b17ad83254628780473d56008d67da278484156ae809aff2597f79c")
formal = read("formal.json", "0f0ee4e8520749257aa693bae2c3dc06cd88f8c2cad6a4983732871648a86cb2")
printed = read("printed.json", "777805c581ff20d85ae8dfbeac723dcf5dcd017c8046596a2661e55227a62890")
geometry = read("geom.json", "a4dcfb4f902d28c75d84026a07b53e77735e7f284f31e68ce7aa995a57c6cda4")
shapes = {g["id"]: g for g in geometry}
assert len(shapes) == len(geometry)
identity = {(t, n): c for t, n, _, c in candidate["referenceIdentityOnly"]}
assert len(identity) == len(set(identity.values())) == 110
workbook = {(t, n): {s: (r, l) for s, r, l in rows} for t, n, rows in candidate["table"]}
assert workbook.keys() == identity.keys()
seen_stations = {x for u in formal["units"] for x in u["stationIds"]}
seen_labels = {(u["townOfficial"], n) for u in formal["units"]
               for n in u.get("printedVillageLabels", [u["nameOfficial"]])}
seen_codes = set(v[0] for v in formal["scopedReference"]["unitCodes"].values())
seen_codes.update(c for u in formal["units"] for c in u.get("referenceMapIds", []))
assert len(formal["units"]) == 468
assert len(formal["scopedReference"]["unitCodes"]) == 421
alias_rows = []
towns = collections.Counter()
stations = set()
for u in printed["units"]:
    name, = u["originalMembers"]
    key = (u["townOfficial"], name)
    code = identity[key]
    assert key not in seen_labels and code not in seen_codes
    assert u["contestId"] == "council:67000:12" and u["workbookSha256"] == candidate["workbookSha256"]
    alias = key == ("龍崎區", "石𥕢里")
    if alias:
        assert u.get("scopeType") is None and u["originalScope"] == "village" and u["researchPR"] == 871
        assert code == "67000300008" and u["rawOriginalMembers"] == ["石\ue001里"]
        alias_rows.append(key)
    else:
        assert u["scopeType"] == "original_single_village_reporting_unit"
    assert u["mappingNotProposed"] and u["boundaryNotProposed"] and u["unitId"] is None
    assert set(u["statisticsAfter"]) == {"ballots_cast", "invalid_votes", "registered_voters", "valid_votes"}
    assert all(type(v) is int and v == 0 for v in u["statisticsAfter"].values())
    assert len(u["candidateVotesControlOnly"]) == 2 and all(type(v) is int and v == 0 for v in u["candidateVotesControlOnly"].values())
    actual = {e["station"]: (e["rows"], e["originalLabelLines"]) for e in u["stationEvidence"]}
    assert actual == workbook[key]
    assert not actual.keys() & seen_stations and not actual.keys() & stations
    if alias:
        assert set(actual) == {"1561"} and u["stationEvidence"][0].get("scopeEvidenceStatus") is None
    else:
        assert all(e["scopeEvidenceStatus"] == "zero_electorate" for e in u["stationEvidence"])
    stations.update(actual)
    shape = shapes[code]
    box = shape["box"]
    assert shape["county"] == "台南市" and shape["townId"] == code[:8]
    assert len(box) == 4 and all(math.isfinite(b) for b in box)
    assert box[0] < box[2] and box[1] < box[3]
    assert re.match(r"^M",shape["d"]) and shape["d"].endswith("Z")
    towns[key[0]] += 1
assert len(alias_rows) == 1
assert sum(towns.values()) == 110 and len(towns) == 34 and len(stations) == 160
print(json.dumps({"printedGroups":110,"towns":len(towns),"distinctSourceStationIds":len(stations),
                  "singleAndCombinedProductionUnitOverlap":0,"productionStationOverlap":0,
                  "referenceIdentityMatches":110,"explicitZeroElectorateFlaggedStations":159,"archivedGlyphEvidenceStation":1561,"alreadyActiveMapUnits":421,
                  "newFormalVotes":0,"newFormalMapUnits":0,"authorizesMapColoring":False}, ensure_ascii=False))
