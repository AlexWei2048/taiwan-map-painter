"""Reproduce station roster CSV from the signed 2026 county gazette attachment.
Usage: python verify.py /path/to/attachment.pdf [--write]
Requires pdftotext; checks the source SHA-256, complete roster, and raw ranges.
"""
import csv
import hashlib
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

SOURCE_SHA256 = "bb039cbd624cb4ae108eda7adde0fb4c7a13378860c85b5aaadb345fc25bf610"
CSV = Path(__file__).with_name("polling-assignments.csv")
NOTES = {"0121": ("美農村", "7-26"), "0170": ("北源村", "17-47")}
ROW = re.compile(r"^臺東縣(?P<town>[^第]+)第(?P<station>[0-9]{4})投開票所")
FIELDS = ("election_date", "county_code", "county_raw", "town_raw", "station",
          "village_raw", "neighborhood_raw", "neighborhood_numbers", "venue_raw",
          "address_raw", "mountain_note_raw", "mountain_village_raw",
          "mountain_neighborhood_raw", "physical_pdf_page")

def neighbors(value):
    if value in {"全村", "全里"}:
        return []
    result = []
    for token in value.split(","):
        assert re.fullmatch(r"[1-9][0-9]*(?:-[1-9][0-9]*)?", token), repr(token)
        lo, _, hi = token.partition("-")
        assert int(lo) <= int(hi or lo)
        result.extend(range(int(lo), int(hi or lo) + 1))
    assert len(result) == len(set(result))
    return result

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SOURCE_SHA256
    pages = subprocess.check_output(["pdftotext", "-layout", pdf, "-"], text=True).split("\f")
    assert len([p for p in pages if p.strip()]) == 11
    rows = []
    for page, body in enumerate(pages, 1):
        lines = body.splitlines()
        for i, line in enumerate(lines):
            if not (m := ROW.match(line)):
                continue
            town, station = m.group("town", "station")
            cols = re.split(r" {2,}", line.strip())
            extra = ""
            mountain_village, mountain_range = "", ""
            if station == "0008":
                # This narrow cell wraps to lines above and below its station row.
                a, b = lines[i-1].strip(), lines[i+1].strip()
                assert a == "3-4,6-7,9-10,16-17,20-" and b == "21"
                cols.append(a + b)
            elif station == "0120":
                assert len(cols) == 4
                a, b = lines[i-1].strip(), lines[i+1].strip()
                assert (a, b) == ("臺東縣卑南族民族自治事務促進發", "展協會")
                cols.insert(1, a+b)
            elif station == "0216":
                assert len(cols) == 4 and cols[1].count(" ") == 1
                cols[1:2] = cols[1].split(" ")
            if station in NOTES:
                mountain_village, mountain_range = NOTES[station]
                assert lines[i-1].strip() == f"含{mountain_village}{mountain_range}鄰"
                assert lines[i+1].strip() == "之山地原住民"
                extra = lines[i-1].strip() + lines[i+1].strip()
            assert len(cols) == 5, (station, cols)
            _, venue, address, village, scope = cols
            assert village.endswith(("村", "里"))
            row = ("2026-11-28", "10014", "臺東縣", town, station, village, scope,
                   ",".join(map(str, neighbors(scope))), venue, address, extra,
                   mountain_village, mountain_range, str(page))
            rows.append(dict(zip(FIELDS, row, strict=True)))

    assert [r["station"] for r in rows] == [f"{i:04d}" for i in range(1, 237)]
    assert len({r["town_raw"] for r in rows}) == 16
    groups = defaultdict(list)
    for r in rows:
        groups[r["town_raw"], r["village_raw"]].append(r)
    assert len(groups) == 139
    exactly_enumerated = whole_count = 0
    for group in groups.values():
        if len(group) == 1 and group[0]["neighborhood_raw"] in {"全村", "全里"}:
            whole_count += 1
            continue
        flat = [n for r in group for n in neighbors(r["neighborhood_raw"])]
        assert flat and sorted(flat) == list(range(1, max(flat) + 1))
        exactly_enumerated += len(flat)
    for r in rows:
        if r["mountain_note_raw"]:
            group = groups[r["town_raw"], r["village_raw"]]
            assert set(neighbors(r["mountain_neighborhood_raw"])) <= {
                n for x in group for n in neighbors(x["neighborhood_raw"])}
            assert set(neighbors(r["mountain_neighborhood_raw"])) > set(neighbors(r["neighborhood_raw"]))
    assert sum(bool(r["mountain_note_raw"]) for r in rows) == 2
    assert whole_count + sum(bool(r["neighborhood_numbers"]) for r in rows) == len(rows)
    print(f"PASS: 236 stations, 16 towns, 139 villages, {whole_count} whole-village rows, "
          f"{exactly_enumerated} explicit neighborhoods, 2 separate mountain exceptions")
    return rows

if __name__ == "__main__":
    result = extract(Path(sys.argv[1]))
    if "--write" in sys.argv:
        with CSV.open("w", encoding="utf-8", newline="") as f:
            out = csv.DictWriter(f, FIELDS, lineterminator="\n")
            out.writeheader()
            out.writerows(result)
    else:
        with CSV.open(encoding="utf-8", newline="") as f:
            assert list(csv.DictReader(f)) == result
