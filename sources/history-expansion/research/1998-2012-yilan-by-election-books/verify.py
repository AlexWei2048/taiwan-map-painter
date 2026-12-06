"""Reconcile the Yilan electoral record and administrative voter rolls with main."""
import argparse
import csv
import hashlib
import json
import pathlib
import re
import subprocess

P = argparse.ArgumentParser()
P.add_argument("source", type=pathlib.Path)
P.add_argument("--repo", type=pathlib.Path, default=pathlib.Path.cwd())
P.add_argument("--write", action="store_true")
args = P.parse_args()
here = pathlib.Path(__file__).resolve().parent
meta = json.loads((here / "metadata.json").read_text())
assert hashlib.sha256(args.source.read_bytes()).hexdigest() == meta["source"]["sha256"]
existing = {r["id"]: r for r in json.loads((args.repo / "assets/history-by-elections.json").read_text())["contests"]}
num = r"([\d,]+)"
roll_re = re.compile(r"^\s*合計\s+" + num +
                     r"\s*\n\s*第\s*(\d+)\s*投開票所\s+(.*?)\s+男\s+" +
                     num + r"\s*\n\s*女\s+" + num + r"\s*$", re.M)
cand_re = re.compile(r"^\s*(\d+)\s+(\S+)\s+([男女])\s+\d+\.\d+\.\d+\s+" +
                     r"(?:([\u3400-\u9fff ]+?)\s+)?" + num + r"\s+([是否])\s*$", re.M)
def page(n):
    return subprocess.check_output(["pdftotext", "-f", str(n), "-l", str(n), "-layout",
                                    str(args.source), "-"], text=True)
def compact(value):
    return re.sub(r"\s+", "", value or "")
def integer(value):
    return int(value.replace(",", ""))
rolls, candidates = [], []
for c in meta["contests"]:
    x = existing[c["id"]]
    name = c["town"]
    notice = compact(page(c["scope_notice"]["pdf_page"]))
    assert c["scope_notice"]["number"] in notice and name + "行政區域乙名" in notice
    assert c["seats"] == x["seats"] == 1
    records = []
    for p in c["electorate_notice"]["pdf_pages"]:
        for total, station, scope, male, female in roll_re.findall(page(p)):
            info = [integer(k) for k in (total, male, female)]
            assert info[0] == info[1] + info[2]
            records.append((name, int(station), scope, *info, p))
    assert [r[1] for r in records] == list(range(1, c["polling_stations"] + 1))
    registered = sum(r[3] for r in records)
    assert registered == c["summary"]["electorate"]
    final_page = compact(page(c["electorate_notice"]["pdf_pages"][-1]))
    assert all(format(sum(r[j] for r in records), ",") in final_page for j in (3, 4, 5))
    rolls.extend(records)
    summary = c["summary"]
    line, = [l for l in page(summary["pdf_page"]).splitlines() if l.strip().startswith("宜蘭縣" + name)]
    printed = [integer(s) for s in re.findall(num, line)[:12]]
    assert len(printed) == 12
    assert printed[0] == summary["population"]
    for key, v in zip(("electorate", "ballots", "valid", "invalid", "issued_not_cast"),
                      (printed[1], *printed[8:12])):
        assert v == summary[key]
        if key != "issued_not_cast":
            assert v == x["turnout"][key]
    assert summary["ballots"] == (summary["valid"] + summary["invalid"])
    cp = c["candidates"]["pdf_page"]
    wp = c["winner_notice"]["pdf_page"]
    rows = []
    for n, who, gender, party, votes, yes in cand_re.findall(page(cp)):
        key = int(n)
        vp = integer(votes)
        winner = yes == "是"
        y, = [y for y in x["candidates"] if y["number"] == key]
        assert (who, gender, compact(party) or "無黨籍", vp, winner) == (
            y["name"], y["gender"], y["party"], y["votes"], y["elected"])
        if winner:
            winner_page = compact(page(wp))
            assert c["winner_notice"]["number"] in winner_page
            assert who in winner_page and format(vp, ",") in winner_page
        rows.append((name, key, who, gender, party, vp, winner, cp, wp if winner else ""))
    assert len(rows) == len(x["candidates"]) and sum(r[5] for r in rows) == summary["valid"]
    assert sum(r[6] for r in rows) == c["seats"]
    candidates.extend(rows)
    print(name, len(records), [sum(r[i] for r in records) for i in (3, 4, 5)], len(rows))
for f, hdr, rows in [
    ("electorate-by-station.csv", "town,station,scope_as_printed,registered,male,female,pdf_page", rolls),
    ("candidate-returns.csv", "town,number,name,gender,party_as_printed,votes,elected,pdf_page,winner_notice_pdf_page", candidates),
]:
    if args.write:
        with (here / f).open("w", newline="") as out:
            w = csv.writer(out, lineterminator="\n")
            w.writerow(hdr.split(","))
            w.writerows(rows)
    else:
        with (here / f).open(newline="") as inp:
            assert list(csv.reader(inp))[1:] == [list(map(str, r)) for r in rows]
