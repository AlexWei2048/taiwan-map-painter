"""Verify published station candidate cells against the official result pages and the upper-level project snapshot.
Usage: python verify.py ROSTER_CSV PROJECT_HISTORY_JSON PAGES_DIR [--write] [--download]
The roster is the published #702 research CSV. --download fetches the 32 station indexes, 32 town subtotals
and the official T2 / T3 station pages at low concurrency; no overview values are imputed at station level.
"""
import concurrent.futures
import csv
import hashlib
import html
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

BASE = "https://vote.cec.gov.tw/2026-local/zh-TW/"
TOWNS = list(zip(
    "臺東市 成功鎮 關山鎮 卑南鄉 鹿野鄉 池上鄉 東河鄉 長濱鄉 太麻里鄉 大武鄉 綠島鄉 海端鄉 延平鄉 金峰鄉 達仁鄉 蘭嶼鄉".split(),
    "台东市 成功镇 关山镇 卑南乡 鹿野乡 池上乡 东河乡 长滨乡 太麻里乡 大武乡 绿岛乡 海端乡 延平乡 金峰乡 达仁乡 兰屿乡".split(),
))
CSV_PATH = Path(__file__).with_name("station-candidate-returns.csv")
FIELDS = ("election_date", "office", "electorate", "county_code", "district", "town_raw", "station",
          "candidacy_id", "ballot_number", "candidate_name_raw", "votes", "source_file")
HASH_PATH = Path(__file__).with_name("source-manifest.json")

def csv_rows(p):
    with p.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))

def set_from_roster(path):
    rows = csv_rows(path)
    assert [r["station"] for r in rows] == [f"{i:04d}" for i in range(1, 237)]
    assert {r["town_raw"] for r in rows} == {x[0] for x in TOWNS}
    return {raw: {r["station"] for r in rows if r["town_raw"] == raw} for raw, _ in TOWNS}

def get_source(files, folder):
    folder.mkdir(exist_ok=True, parents=True)
    def run(name):
        p = folder / name
        if not p.is_file():
            subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "30",
                            BASE + kind(name[:7]) + "/" + name, "-o", str(p)], check=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        tuple(pool.map(run, files))

def cell(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()

def kind(name):
    return "T2" if int(name[5:7]) <= 11 else "T3"

# Exact variants observed in the two sources. Used only for identity checks,
# not a proposed correction of any official or project name.
NAME_VARIANTS = {
    (7, "6"): ("巫化‧巴阿立佑司", "巫化•巴阿立佑司"),
    (13, "3"): ("余瑋廷 Kavas Ispalidaz", "余瑋廷\nKavas Ispal idaz"),
    (14, "2"): ("章正輝 Lemaljiz‧Kusaza", "章正輝\nLemal jiz•Kusaza"),
}

def parse_page(pages, name, town, district, candidates):
    source = (pages / name).read_text()
    label = "平地原住民" if district <= 11 else "山地原住民"
    assert f"<b>臺東縣 縣議員選舉 第{district}選舉區({label}) {town} 候選人得票數</b>" in source, name
    header = re.search(r"總投票所數:\s*(\d+/\d+)", source)
    tbody = re.search(r"<tbody>(.*?)</tbody>", source, re.S)[1]
    found = {}
    for tr in re.findall(r"<tr>(.*?)</tr>", tbody, re.S):
        cells = [cell(t) for t in re.findall(r"<td\b[^>]*>(.*?)</td>", tr, re.S)]
        assert len(cells) == 7, (name, cells)
        _, number, raw_name, _, vote, _, _ = cells
        assert number not in found
        project_name = candidates[number]["candidate_name_official"]
        variant = NAME_VARIANTS.get((district, number))
        assert raw_name.split() == project_name.split() or (raw_name, project_name) == variant, (name, cells)
        assert re.fullmatch(r"\d{1,3}(?:,\d{3})*|\d+", vote), (name, cells)
        found[number] = (raw_name, int(vote.replace(",", "")))
    assert set(found) == set(candidates), name
    return found, header[1] if header else "not_printed"

# (district, town index) from the official menu, cross-checked with the result titles.
SCOPES = [(7, 1), (8, 4), (8, 16), (9, 9), (9, 10), (9, 14), (9, 15), (10, 3), (10, 5), (10, 6), (10, 12), (10, 13), (11, 2), (11, 7), (11, 8), (11, 11), (12, 2), (12, 4), (12, 7), (12, 8), (12, 13), (13, 3), (13, 5), (13, 6), (13, 12), (14, 1), (14, 9), (14, 11), (14, 14), (15, 10), (15, 15), (16, 16)]
def review(roster, history, pages, write=False, download=False):
    assignments = set_from_roster(roster)
    project = json.loads(history.read_bytes())
    contests = {x["contest_id"]: x for x in project["contests"] if
                x["election_id"] == "2026-council" and x["county_name"] == "台东县" and x["electorate"] in {"plains","mountain"}}
    assert len(contests) == 10
    town_check = {(x["town"],x["candidateId"]):x["votes"] for x in project["rows"] if
                  x["type"] == "council" and x["county"] == "台东县" and x["electorate"] in {"plains","mountain"} and x["level"] == "town"}
    assert len(town_check) == 77
    files, headers, rows, town_totals = [], Counter(), [], {}
    dist_totals = {d:Counter() for d in range(7,17)}
    for d, i in SCOPES:
        town, _ = TOWNS[i-1]
        base = f"10014{d:02d}{i*10:03d}000"
        files += [base+"0000_PS.json",base+"0000.html"]
    assert len(set(files)) == len(files) == 64
    if download:
        get_source(files,pages)
    for d, i in SCOPES:
        base = f"10014{d:02d}{i*10:03d}000"
        idx = json.loads((pages/(base+"0000_PS.json")).read_bytes())
        files += [base+str(k).zfill(4)+".html" for k in idx]
    assert len(set(files)) == len(files) == 536
    if download:
        get_source(files[64:],pages)
    hashes = {name:hashlib.sha256((pages/name).read_bytes()).hexdigest() for name in files}
    zeroes, seen_checks = 0, set()
    for d, i in SCOPES:
        town, simplified = TOWNS[i-1]; electorate = "plains" if d <= 11 else "mountain"
        base = f"10014{d:02d}{i*10:03d}000"
        cid = f"council:10014:{d:02d}"
        assert simplified in contests[cid]["scope_names"][0] and contests[cid]["electorate"]==electorate
        candidates = {x["ballot_number"]:x for x in project["candidacies"] if x["contest_id"]==cid}
        assert candidates
        index = json.loads((pages/(base+"0000_PS.json")).read_bytes())
        stations = [str(k).zfill(4) for k in index]
        assert len(stations) == len(set(stations)) and set(stations) == assignments[town], town
        total = Counter()
        for station in sorted(stations):
            name = base + station + ".html"
            votes, header = parse_page(pages, name, town, d, candidates)
            headers[header] += 1
            for n,(raw,v) in votes.items():
                zeroes += v==0
                candidate = candidates[n]["candidacy_id"]
                rows.append(dict(zip(FIELDS,("2026-11-28","council",electorate,"10014",str(d),town,station,candidate,n,raw,str(v),name),strict=True)))
                total[n] += v
        official,_ = parse_page(pages,base+"0000.html",town,d,candidates)
        assert {k:v[1] for k,v in official.items()} == dict(total), (town,official,total)
        for k,v in total.items():
            key=(simplified,candidates[k]["candidacy_id"])
            assert town_check[key] == v
            seen_checks.add(key)
        town_totals[f"{d}:{town}"]={"district":d,"stations":len(stations),"byBallot":dict(total)}
        dist_totals[d].update(total)
    assert set(town_check) == seen_checks
    for d,total in dist_totals.items():
        cid=f"council:10014:{d:02d}"
        assert total=={x["ballot_number"]:x["votes"] for x in project["candidacies"] if x["contest_id"] == cid}
        assert total.total()==contests[cid]["valid_votes"]
    assert sum(len(v) for v in dist_totals.values())==28
    manifest={"baseURL":BASE,"pageSHA256":hashes,"rawStationHeaderCounts":dict(headers),
              "checks":{"stationBallotRows":len(files)-64,"towns":16,"districts":10,"candidateCells":len(rows),
                        "voteCellsWithExplicitZero":zeroes,"townCandidateCellsMatched":len(seen_checks),
                        "districtCandidateCellsMatched":28,"districtValidVoteTotalsMatched":10,
                        "totalCandidateVotes":sum(t.total() for t in dist_totals.values()),
                        "byElectorate":{e:{"stationBallotRows":sum(t["stations"] for t in town_totals.values()
                                                                     if (t["district"]<=11)==(e=="plains")),
                                         "candidateCells":sum(r["electorate"]==e for r in rows),
                                         "validVotesSummedFromCandidateVotes":sum(v.total() for d,v in dist_totals.items()
                                                                                  if (d<=11)==(e=="plains"))}
                                        for e in ("plains","mountain")},
                        "townsByElection":town_totals},
              "nameVariants":[{"district":d,"ballotNumber":n,"officialWeb":v[0],"project":v[1]}
                              for (d,n),v in NAME_VARIANTS.items()]}
    if write:
        with CSV_PATH.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, FIELDS, lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
        HASH_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False)+"\n")
    else:
        assert rows == csv_rows(CSV_PATH)
        assert manifest == json.loads(HASH_PATH.read_bytes())
    print("PASS:", manifest["checks"], "Headers:", dict(headers))

if __name__ == "__main__":
    review(*map(Path, sys.argv[1:4]), write="--write" in sys.argv, download="--download" in sys.argv)
