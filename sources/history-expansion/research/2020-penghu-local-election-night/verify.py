"""Extract the two seven-page Penghu reference returns and reconcile project aggregates.

Usage: python verify.py /directory/with/president.pdf-and-regional.pdf
Run from the repository root. Output is the structure saved as evidence.json.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

COUNTY = "澎湖县"
TOWNS = dict(zip(("馬公市", "湖西鄉", "白沙鄉", "西嶼鄉", "望安鄉", "七美鄉"),
                 ("马公市", "湖西乡", "白沙乡", "西屿乡", "望安乡", "七美乡")))
FIELDS = ("ballot1", "ballot2", "ballot3", "valid_votes", "invalid_votes", "ballots_cast",
          "issued_not_cast", "ballots_issued", "unused", "registered_voters")
CORE = (9, 5, 3, 4)
ORIGINALS = {
    "president": ("265b69fb-c7f4-484c-b1e0-122e4a123cf4", "77ca4fbad83b28b9cecdd2f5a276c51fa567dc1d1da67a93a83b19a560d673b6"),
    "regional": ("d50b1ff2-547e-4187-a489-f3f3fd05a3da", "098d316172eb5d037ec86355cf94bb3ef76341fa283c61b3875043c935bcce2d"),
}


def read(path):
    return json.loads(Path(path).read_text())


def numbers(parts):
    assert len(parts) == 11 and re.fullmatch(r"\d+\.\d+%?", parts[-1]), parts
    a = [int(x.replace(",", "")) for x in parts[:-1]]
    assert sum(a[:3]) == a[3] and a[3] + a[4] == a[5]
    assert a[5] + a[6] == a[7] and a[7] + a[8] == a[9]
    return a


def total(rows):
    return list(map(sum, zip(*rows)))


directory = Path(sys.argv[1])
out = {"electionDate": "2020-01-11", "county": COUNTY, "fields": FIELDS,
       "sourceKind": "county_election_commission_reference_copy",
       "sourceListing": "https://web.cec.gov.tw/phec/article/list/4294",
       "retrievedOn": "2026-12-07", "ballots": {}}
out["linkedTasks"] = {"president": ["9698aaae5864c78c488ff8bd", "c91b0976bcd7afd57efc1bb3"],
                      "regional": ["99eb4970517f914831ebb490", "34136763f3d5c24863505df2"]}
for ballot, (uuid, sha) in ORIGINALS.items():
    pdf = directory / f"{ballot}.pdf"
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == sha
    pages = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], text=True).strip().split("\f")
    assert len(pages) == 7
    summary = {parts[0]: numbers(parts[1:]) for line in pages[0].splitlines()
               if (parts := line.split()) and parts[0] in {"合計", *TOWNS}}
    assert len(summary) == 7
    precincts = []
    for page, (original, town) in enumerate(TOWNS.items(), 2):
        s = pages[page - 1]
        assert f"（{original}）" in s and "※本表僅供參考" in s
        lines = [line.split() for line in s.splitlines()]
        subtotals = [numbers(l[1:]) for l in lines if l and l[0] == "合計"]
        assert subtotals == [summary[original]]
        rows = [{"number": int(l[0]), "village": l[1], "values": numbers(l[2:])}
                for l in lines if len(l) >= 3 and l[0].isdigit() and not l[1].isdigit()]
        assert total([row["values"] for row in rows]) == summary[original]
        precincts.extend(dict(row, town=town, page=page) for row in rows)
    assert [row["number"] for row in precincts] == list(range(1, 120))
    assert total([summary[town] for town in TOWNS]) == summary["合計"]
    out["ballots"][ballot] = {
        "url": f"https://web.cec.gov.tw/api/file/{uuid}.pdf", "sha256": sha,
        "summaryPage": 1, "countyValues": summary["合計"],
        "townValues": {TOWNS[k]: summary[k] for k in TOWNS}, "precincts": precincts}
    p = ballot == "president"
    asset = read(f"assets/history-{'president' if p else 'legislative'}-2020.json")
    if p:
        c, = (r for r in asset["contests"] if r["county_name"] == COUNTY)
        registered = {"": [c[FIELDS[i]] for i in CORE]}
        registered.update({r["town"]: [r[FIELDS[i]] for i in CORE] for r in asset["townProfiles"] if r["county"] == COUNTY})
    else:
        t = read("assets/history-legislative-turnout-2020.json")["ballots"]["regional"]
        registered = {"": t["county"][COUNTY], **t["town"][COUNTY]}
        assert t["district"][COUNTY] == {"1": [summary["合計"][i] for i in CORE]}
    expected = {"": summary["合計"], **out["ballots"][ballot]["townValues"]}
    assert set(registered) == set(expected)
    for town, values in expected.items():
        assert registered[town] == [values[i] for i in CORE], (ballot, town, registered[town], values)
        vote_rows = [r for r in asset["rows"] if r["county"] == COUNTY and r["electorate"] == "regional"
                     and r["town"] == town and r["level"] == ("town" if town else "county")]
        assert len(vote_rows) == 3 and {str(r["number"]): r["votes"] for r in vote_rows} == dict(zip("123", values[:3]))
        if not town and not p:
            district_rows = [r for r in asset["rows"] if r["county"] == COUNTY and r["electorate"] == "regional" and r["level"] == "district"]
            assert len(district_rows) == 3 and {str(r["number"]): r["votes"] for r in district_rows} == dict(zip("123", values[:3]))
# One precinct per line makes the handoff reviewable without changing JSON types.
encoded = json.dumps(out, ensure_ascii=False, indent=2)
encoded = re.sub(
    r'(?m)^ {8}\{\n {10}"number":.*?^ {8}\}',
    lambda m: " " * 8 + json.dumps(json.loads(m[0]), ensure_ascii=False),
    encoded,
    flags=re.S,
)
print(encoded)
