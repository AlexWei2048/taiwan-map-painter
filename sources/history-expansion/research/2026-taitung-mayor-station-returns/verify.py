"""Verify published station candidate cells against the official result pages and the upper-level project snapshot.
Usage: python verify.py ROSTER_CSV PROJECT_HISTORY_JSON PAGES_DIR [--write] [--download]
The roster is the published #702 research CSV. --download fetches the 16 station indexes
and 236 public TC pages at low concurrency; no overview values are imputed at station level.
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

BASE = "https://vote.cec.gov.tw/2026-local/zh-TW/TC/"
TOWNS = list(zip(
    "臺東市 成功鎮 關山鎮 卑南鄉 鹿野鄉 池上鄉 東河鄉 長濱鄉 太麻里鄉 大武鄉 綠島鄉 海端鄉 延平鄉 金峰鄉 達仁鄉 蘭嶼鄉".split(),
    "台东市 成功镇 关山镇 卑南乡 鹿野乡 池上乡 东河乡 长滨乡 太麻里乡 大武乡 绿岛乡 海端乡 延平乡 金峰乡 达仁乡 兰屿乡".split(),
))
STATS = ["registered_voters", "ballots_cast", "valid_votes", "invalid_votes"]
CSV_PATH = Path(__file__).with_name("station-candidate-returns.csv")
FIELDS = ("election_date", "office", "county_code", "town_raw", "station",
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
                            BASE + name, "-o", str(p)], check=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        tuple(pool.map(run, files))

def cell(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()

def review(roster, history, pages, write=False, download=False):
    assignments = set_from_roster(roster)
    project = json.loads(history.read_bytes())
    candidates = {x["ballot_number"]: x for x in project["candidacies"]
                  if x["contest_id"] == "mayor:10014"}
    assert set(candidates) == {"1", "2", "3", "4"}
    existing = {(x["town"], x["number"]): x["votes"] for x in project["rows"]
                if x["type"] == "mayor" and x["county"] == "台东县" and x["level"] == "town"}
    assert len(existing) == 64
    town_profiles = {x["town"]: x for x in project["townProfiles"]
                     if x["office"] == "mayor" and x["county"] == "台东县"}
    assert len(town_profiles) == 16
    county = next(x for x in project["contests"] if x["contest_id"] == "mayor:10014")
    files, details, rows, county_votes = [], {}, [], Counter()
    for i, (town, _) in enumerate(TOWNS, 1):
        base = f"1001400{i*10:03d}000"
        files += [base+"0000_PS.json", *(base+s+".html" for s in sorted(assignments[town]))]
    if download:
        get_source(files, pages)
    hashes = {s: hashlib.sha256((pages/s).read_bytes()).hexdigest() for s in files}
    zero_vote_cells = 0
    for i, (town, simplified) in enumerate(TOWNS, 1):
        base = f"1001400{i*10:03d}000"
        index = json.loads((pages / (base+"0000_PS.json")).read_bytes())
        assert all(str(n).isdigit() for n in index)
        station_list = [str(n).zfill(4) for n in index]
        assert len(station_list) == len(set(station_list))
        assert set(station_list) == assignments[town], town
        town_votes = Counter()
        for station in sorted(station_list):
            file = base + station + ".html"
            source = (pages / file).read_text()
            assert f"<b>臺東縣 縣長選舉 {town} 候選人得票數</b>" in source
            header = re.search(r"總投票所數:\s*(\d+/\d+)", source)
            details[header[1] if header else "not_printed"] = details.get(header[1] if header else "not_printed", 0)+1
            cells = re.search(r"<tbody>(.*?)</tbody>", source, re.S)[1]
            seen = set()
            for tr in re.findall(r"<tr>(.*?)</tr>", cells, re.S):
                fields = [cell(t) for t in re.findall(r"<td\b[^>]*>(.*?)</td>", tr, re.S)]
                assert len(fields) == 7, (file, fields)
                _, number, raw_name, _, vote, _, _ = fields
                entity = candidates[number]
                assert number not in seen and raw_name == entity["candidate_name_official"]
                assert re.fullmatch(r"\d{1,3}(?:,\d{3})*|\d+", vote), (file, vote)
                n = int(vote.replace(",", ""))
                zero_vote_cells += n == 0
                seen.add(number)
                town_votes[number] += n
                rows.append(dict(zip(FIELDS, ("2026-11-28", "mayor", "10014", town, station,
                            entity["candidacy_id"], number, raw_name, str(n), file), strict=True)))
            assert seen == set(candidates)
        assert all(town_votes[n] == existing[simplified, n] for n in candidates), (town, town_votes)
        assert sum(town_votes.values()) == town_profiles[simplified]["valid_votes"]
        county_votes.update(town_votes)
    assert all(county_votes[n] == c["votes"] for n, c in candidates.items())
    assert sum(county_votes.values()) == county["valid_votes"] == 112213
    assert len(rows) == 944 and len(files) == 252
    manifest = {"baseURL": BASE, "pageSHA256": hashes, "rawStationHeaderCounts": details,
                "checks": {"stations": 236, "towns": 16, "candidateCells": 944,
                           "voteCellsWithExplicitZero": zero_vote_cells,
                           "upperCandidateCellsMatched": 68, "upperValidVoteTotalsMatched": 17,
                           "totalCandidateVotes": sum(county_votes.values()),
                           "countyCandidateVotesByBallot": dict(county_votes)}}
    if write:
        with CSV_PATH.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, FIELDS, lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
        HASH_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False)+"\n")
    else:
        assert rows == csv_rows(CSV_PATH)
        assert manifest == json.loads(HASH_PATH.read_bytes())
    print("PASS:", manifest["checks"], "Headers:", details)

if __name__ == "__main__":
    review(*map(Path, sys.argv[1:4]), write="--write" in sys.argv, download="--download" in sys.argv)
