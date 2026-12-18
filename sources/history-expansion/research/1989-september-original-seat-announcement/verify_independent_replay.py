#!/usr/bin/env python3
"""Check the pin and compare the independently transcribed positive rows with the current formal records."""
import hashlib
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent
while not (root / "AGENTS.md").is_file():
    if root == root.parent:
        raise RuntimeError("repository root not found")
    root = root.parent
def read(path):
    return json.loads((root / path).read_text(encoding="utf-8"))
data = read("sources/history-expansion/research/1989-september-original-seat-announcement/independent-replay.json")
source = data["source"]
pdf = (root / source["archive"]).read_bytes()
assert len(pdf) == source["pdfBytes"]
assert hashlib.sha256(pdf).hexdigest() == source["sha256"]
assert hashlib.sha1(f"blob {len(pdf)}".encode() + bytes([0]) + pdf).hexdigest() == source["pdfBlob"]
rows = data["positiveRows"]
formal = read(data["formalSources"]["formalQuotas"])["records"]
taipei = read(data["formalSources"]["taipeiQuotas"])["districts"]
assert len(rows) == len({(r["office"], r["scopeAsPrinted"]) for r in rows}) == 19
for r in rows:
    n = re.search(r"第(\d+)選舉區", r["scopeAsPrinted"])
    if r["office"] == "provincial-council":
        actual = [x["womenReservedSeats"] for x in formal if x["year"] == 1989 and x["taskId"] == r["taskId"]]
    elif r["scopeAsPrinted"].startswith("台北市"):
        actual = [x["statutory_women_reserved_seats_from_city_history"] for x in taipei if x["district_no"] == int(n[1])]
    else:
        actual = [x["womenReservedSeats"] for x in formal if x["taskId"] == r["taskId"] and x["district"] == int(n[1])]
    assert actual == [r["originalValue"]] and r["originalValue"] > 0
    assert r["printedPage"] == r["sourcePage"] + 27
assert data["kaohsiungCouncilDistrict4"]["originalQuota"] is None
assert [(x["seats"], x["source_women_reserved_seats"]) for x in data["separateLegislativeGroups"]] == [(58, 5), (12, 1), (8, 1)]
print("19 positive quota rows match; PDF fingerprint matches; group observations and blank isolated")
