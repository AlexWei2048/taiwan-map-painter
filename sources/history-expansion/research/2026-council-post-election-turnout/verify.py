#!/usr/bin/env python3
"""Reproduce the first-party CEC ST HTML transcription. Python stdlib only."""
import argparse
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from html import unescape
import json
from pathlib import Path
import re
from urllib.request import urlopen
from zipfile import ZipFile

FIELDS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
BASE = "https://vote.cec.gov.tw/2026-local/zh-TW/ST/"
CODES = "09020 10002 10004 10005 10008 10009 10010 10013 10014 10015 10016 10017 10018 10020 63000 66000 68000".split()

def getdata(raw, prefix):
    s = raw.decode("utf-8")
    title = re.findall(r"<b>([^<>]+議員選舉 選舉概況)</b>", s)
    stamp = re.findall(r"資料時間:&nbsp;([^<]+)</span>", s)
    headings = [re.sub(r"\s+", "", x) for x in re.findall(r"<th\b[^>]*>(.*?)</th>", s, re.S)]
    assert title and stamp and headings == ["選舉區", "選舉人數", "投票數", "有效票數", "無效票數", "投票率%"], prefix
    rows = {}
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", s, re.S):
        c = [unescape(v).strip() for v in re.findall(r"<td\b[^>]*>(.*?)</td>", r, re.S)]
        if not c:
            continue
        assert len(c) == 6, c
        m = re.fullmatch(r"第\s*(\d+)\s*選舉區(?:\((平地原住民|山地原住民)\))?", c[0])
        assert m, c[0]
        k = f"council:{prefix}:{int(m[1]):02d}"
        assert k not in rows, k
        electorate = {"平地原住民": "plains", "山地原住民": "mountain", None: "regional"}[m[2]]
        n, b, v, i = [int(x.replace(",", "")) for x in c[1:5]]
        assert n > 0 and n >= b == v + i and min(v, i) >= 0, k
        assert (Decimal(100*b)/n).quantize(Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal(c[5]), k
        rows[k] = [c[0], electorate, n, b, v, i, c[5]]
    return title[0], stamp[0], rows

def build(repo, raw_dir, expected=None):
    d = json.loads((repo/"assets/history-2026.json").read_text())
    queue = json.loads((repo/"reports/backfill-task-library.json").read_text())["records"]
    known = {x["contest_id"]:x for x in d["contests"] if x["election_id"] == "2026-council"}
    pending = {k for k,x in known.items() if x.get("turnout_source",{}).get("pendingOfficialTable") is True}
    votes = defaultdict(int)
    numbers = defaultdict(set)
    for x in d["candidacies"]:
        k = x["contest_id"]
        if k in known:
            assert x["ballot_number"] not in numbers[k], k
            numbers[k].add(x["ballot_number"])
            votes[k] += x["votes"]
    sources, out = [], []
    observed, covered_pending, already = set(), set(), []
    totals = Counter()
    for code in CODES:
        u = BASE+code+"000000000000.html"
        if raw_dir is None:
            with urlopen(u, timeout=25) as r:
                raw = r.read()
        elif isinstance(raw_dir, ZipFile):
            raw = raw_dir.read(f"{code}.html")
        else:
            raw = (raw_dir/f"{code}.html").read_bytes()
        title, stamp, table = getdata(raw, code)
        digest = sha256(raw).hexdigest()
        if expected:
            orig = next(x for x in expected["sources"] if x["countyCode"] == code)
            assert digest == orig["sha256"], ("Official page bytes changed after snapshot; comparison paused", u)
        assert stamp == "12/04 13:02", (u, stamp)
        assert set(table) == {k for k in known if k.split(":")[1] == code}, code
        county = known[next(iter(table))]["county_name"]
        task_ids = [x["taskId"] for x in queue if x["year"] == 2026 and x["office"] == "council" and x["county"].split("／")[0] == county and x["field"] == "source_verification"]
        assert len(task_ids) == 1, (county, task_ids)
        sources.append(dict(countyCode=code, county=county, title=title, url=u, pageLocator="選舉概況 / tbody", sourceTimeRaw=stamp, sha256=digest, byteCount=len(raw), sourceRows=len(table), sourceVerificationTaskId=task_ids[0]))
        for k, row in table.items():
            label, kind, n, b, v, i, pct = row
            assert k not in observed, k
            observed.add(k)
            x = known[k]
            assert x["electorate"] == kind, (k,kind,x["electorate"])
            assert list(row[2:6]) == [x[f] for f in FIELDS], (k,row,[x[f] for f in FIELDS])
            assert numbers[k] and v == votes[k], (k,v,votes[k])
            if k not in pending:
                already.append(k)
                continue
            covered_pending.add(k)
            totals.update(dict(zip(FIELDS, [n,b,v,i])))
            out.append([k,label,n,b,v,i,pct,votes[k],len(numbers[k])])
    assert covered_pending == pending and len(pending) == 161
    assert len(sources) == 17 and len(observed) == 166
    assert len(already) == 5 and len(out)==len({r[0] for r in out})
    assert totals["ballots_cast"] == totals["valid_votes"] + totals["invalid_votes"]
    return dict(schemaVersion=1, electionDate="2026-11-28", snapshotDate="2026-12-07", sourceKind="official_post_election_web_overview", baseMain="90323fec859265119944fbd1abf00d022fb92145", taskScope="contest turnout statistics only; not candidate identity, official final legal notice, town turnout, or geography", sources=sources, officialRowsChecked=len(observed), evidenceRows=len(out), alreadyOfficialContestIds=sorted(already), evidenceRowTotals=dict(totals), columns=["contest_id","source_label",*FIELDS,"turnout_percent_literal","current_candidate_vote_sum","current_candidate_count"], rows=out)

if __name__ == "__main__":
    a=argparse.ArgumentParser()
    a.add_argument("--repo",type=Path,default=Path.cwd())
    a.add_argument("--raw-dir",type=Path)
    a.add_argument("--online", action="store_true", help="Check current first-party HTTPS pages against archived digests")
    a.add_argument("--write",action="store_true",help="Generate a new evidence JSON (review any changes)")
    ns=a.parse_args()
    output=Path(__file__).with_name("district-turnout.json")
    previous=None if ns.write else json.loads(output.read_text())
    if ns.online or ns.raw_dir:
        result=build(ns.repo,ns.raw_dir,previous)
    else:
        with ZipFile(Path(__file__).with_name("cec-overviews.zip")) as z:
            result=build(ns.repo,z,previous)
    if ns.write:
        output.write_text(json.dumps({k:v for k,v in result.items() if k!="rows"},ensure_ascii=False,indent=2)[:-2]+',\n  "rows": [\n'+',\n'.join('    '+json.dumps(r,ensure_ascii=False) for r in result['rows'])+'\n  ]\n}\n')
    else:
        assert result == previous
    print(f'{result["officialRowsChecked"]} official rows matched; {result["evidenceRows"]} previously pending; totals={result["evidenceRowTotals"]}')
