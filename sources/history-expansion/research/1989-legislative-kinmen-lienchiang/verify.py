"""Run from any directory: python3 <path>/verify.py."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
data = json.loads((here / "evidence.json").read_text(encoding="utf-8"))
base = json.loads((here.parent.parent / "legislative-1989-secondary-staging.json").read_text(encoding="utf-8"))
contest = next(r for r in base["contests"] if r["district"] == data["district"])
assert base["date"] == data["date"]
assert data["ballotRoster"] == [r["name"] for r in contest["candidates"]]
assert data["candidateNumbers"] == [r["number"] for r in contest["candidates"]]
towns, stats = data["townReturns"], data["countyReturns"]
assert len({r["town"] for r in towns}) == 4
assert all(len(r["votes"]) == 4 and all(type(n) is int and n >= 0 for n in r["votes"]) for r in towns)
local = list(map(sum, zip(*(r["votes"] for r in towns))))
assert local == stats["matsuPressPdf5Reported"] == stats["lienchiangChronicleReported"]
assert sum(local) == stats["validVotesDerivedFromCandidateSum"]
assert stats["ballotsCastReported"] - sum(local) == stats["unclassifiedCastMinusCandidateSum"]
assert stats["registeredVotersReported"] >= stats["ballotsCastReported"] and stats["invalidVotesReported"] is None
assert round(100 * stats["ballotsCastReported"] / stats["registeredVotersReported"], 2) == stats["regionalTurnoutPctReported"]
cmp = data["jointDistrictSourceComparison"]
assert cmp["mainSecondaryStaging"] == [r["votes"] for r in contest["candidates"]]
assert [a + b for a, b in zip(cmp["kinmenInMatsuPressPdf7TelephonePreliminary"], local)] == cmp["matsuPressPdf7TelephonePreliminary"]
assert [a - b for a, b in zip(cmp["matsuPressPdf7TelephonePreliminary"], cmp["mainSecondaryStaging"])] == cmp["deltaPreliminaryMinusMain"]
assert sum(cmp["mainSecondaryStaging"]) == contest["statistics"]["valid_votes"] == 19868
print("Verified: 16 town vote cells, 4 independent county totals, 3 joint district discrepancies; no missing fields imputed.")
