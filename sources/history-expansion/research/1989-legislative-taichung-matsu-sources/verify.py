"""Validate mappings against the tracked 1989 staging file."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
load = lambda p: json.loads(p.read_text(encoding="utf8"))
evidence = load(root / "evidence.json")
staging = load(root.parent.parent / "legislative-1989-secondary-staging.json")
assert staging["date"] == evidence["date"]
ta = evidence["taichungCounty"]
district = next(c for c in staging["contests"] if c["district"] == ta["district"])
book, paper = ta["officialInstitutionRetrospective"], ta["researchArticle"]
assert len(district["candidates"]) == paper["registeredCandidateCountCorroborated"]
assert district["sourceSeats"] == paper["seatCountCorroborated"]
assert {c["name"] for c in district["candidates"] if c["elected_as_listed"]} == set(book["electedNamesInSourceOrder"])
assert set(paper["explicitNotElected"]) <= {c["name"] for c in district["candidates"] if not c["elected_as_listed"]}
assert set(paper["kmtNomineesCorroboratedNotOfficialRegistration"]) <= {c["name"] for c in district["candidates"] if c["party_as_listed"] == "中國國民黨"}
lienchiang = evidence["lienchiangCounty"]
stations = lienchiang["stations"]
assert [r[0] for r in stations] == list(range(1, 16))
assert all(len(r) == 3 and all(r[1:]) for r in stations)
crosswalk = lienchiang["townStationCrosswalk"]
assert {k: len(v) for k, v in crosswalk.items()} == {"南竿鄉": 7, "北竿鄉": 5, "莒光鄉": 2, "東引鄉": 1}
assert sorted(n for ns in crosswalk.values() for n in ns) == [r[0] for r in stations]
print("Verified: Taichung county candidate count, seats and winners; 15 Lienchiang stations map once to four towns.")
