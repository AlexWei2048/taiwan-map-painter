"""Fetch official posted data or use a cache, compare to the runtime snapshot.
Usage: python3 verify.py /path/to/cache [--fetch]
Run at the recorded baseline for exact reproduction, or at current main to refresh.
"""
import hashlib
import json
import subprocess
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parents[4]
base = "https://db.cec.gov.tw/static/elections/data/profiles/ELC/T2/T1/8178fcf3d7aabd51203614f208b75031"
f = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
k = ("votable_population", "vote_ticket", "valid_ticket", "invalid_ticket")
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
fetch = "--fetch" in sys.argv[2:]


def get(level, key):
    url = f"{base}/{level}/{key}.json"
    p = cache / f"{key}.json"
    if fetch and not p.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "25", url, "-o", str(p)], check=True)
    raw = p.read_bytes()
    return {"url": url, "sha256": hashlib.sha256(raw).hexdigest()}, json.loads(raw)


snapshot_js = """
const fs=require('fs'),l=require('./history-local.js');
const fetcher=async u=>{const p=u.split('?')[0];return {ok:fs.existsSync(p),json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
(async()=>{const s=await l.load(2002,fetcher); const by=await l.loadCouncilTownArchive(s,fetcher);
process.stdout.write(JSON.stringify({contests:s.contests,by}));})().catch(e=>{console.error(e);process.exit(1)});
"""
bl = json.loads(subprocess.check_output(["node", "-e", snapshot_js], cwd=root))
sects = {(c["county_name_official"], c["district_number"]): c for c in bl["contests"]
         if c["election_id"] == "2002-council" and c["electorate"] == "regional"
         and c["election_date"] == "2002-01-26"}
baseline = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
national_key = "00_000_00_000_0000"
nc, index = get("C", national_key)
counties = {f"{r['prv_code']}_{r['city_code']}_00_000_0000": r for r in index[national_key]}
with ThreadPoolExecutor(max_workers=6) as pool:
    data = list(pool.map(lambda key: get("D", key), counties))
total = Counter()
results, differences, district_diffs = [], [], []
tn = {}
for countyrow, (proof, groups) in zip(counties.values(), data):
    n = countyrow["area_name"]
    stats = Counter(counties=1)
    for gr, rows in groups.items():
        d = int(gr.split("_")[2])
        c = sects[(n, d)]
        contest = c["contest_id"]
        old = bl["by"][contest]
        profiles = {x["town"]: x for x in old["town_profiles"]}
        towns = {x["town_official"]: x["town"] for x in old["rows"]}
        assert len(rows) == len(profiles) == len(towns), (n, d)
        assert len({x["area_name"] for x in rows}) == len(rows)
        stats["districts"] += 1
        for a in rows:
            t = towns[a["area_name"]]
            v = [a[key] for key in k]
            w = [profiles[t][key] for key in f]
            stats["towns"] += 1
            stats["matching_fields"] += sum(x == y for x, y in zip(v, w))
            if v != w:
                differences.append(dict(contest_id=contest, town=t, source_town=a["area_name"],
                                        source_group=gr, source_dept=a["dept_code"], cec_web=v, runtime=w,
                                        runtime_source=profiles[t].get("source_url")))
            if n == "臺南縣":
                tn[t] = dict(contest_id=contest, source_group=gr, source_dept=a["dept_code"], cec_web=v, runtime=w)
        cec_sum = [sum(a[key] for a in rows) for key in k]
        site = [c[key] for key in f]
        # County/town summary mismatches are not attributed to missing ballots or reallocated.
        if cec_sum != site:
            district_diffs.append(dict(contest_id=contest, cec_town_sum=cec_sum, runtime_district=site))
    total.update(stats)
    results.append(dict(county=n, **proof, **stats))
assert len(sects) == total["districts"], (len(sects), total)
assert sum(t["cec_web"][0] for t in tn.values()) == 801207
assert all(t["cec_web"] == t["runtime"] for t in tn.values())
n_pub = next(r for r in counties.values() if r["area_name"] == "臺南縣")
assert [sum(t["cec_web"][i] for t in tn.values()) for i in range(4)] == [n_pub[x] for x in k]
tainan = {}
for town, county_reg in (("新化镇", 32558), ("安定乡", 21631)):
    a = tn[town]
    d = sects[("臺南縣", 6 if town == "新化镇" else 7)]
    assert a["contest_id"] == d["contest_id"]
    tainan[town] = dict(**a, county_report_registered=county_reg,
                         county_report_minus_cec=county_reg - a["cec_web"][0],
                         runtime_district=[d[x] for x in f])
print(json.dumps(dict(baseline=baseline, fields=f, totals=dict(total), national_index=nc,
                      scope="2002-01-26 regional county and provincial-city councils",
                      counties=results, raw_differences=differences, district_differences=district_diffs,
                      tainan_county_conflicts=tainan), ensure_ascii=False, indent=2))
