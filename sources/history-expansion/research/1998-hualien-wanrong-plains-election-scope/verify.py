"""Verify the transcribed NCCU named rows and CEC digital-source cross-tab.
python3 verify.py /tmp/cec-1998 --fetch    # omit --fetch with prepared source files
"""
import csv
import hashlib
import json
import subprocess
import sys
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
db = 'https://db.cec.gov.tw/static/elections/data'
hl = 'ELC/T2/T2/8264e79befb42f8d0f93d1f0ad609407'
hc = 'ELC/T2/T3/0d8aa15b66488c2fbff4deabe4a760a3'
sources = {}
def fetch(name, path):
    url = f'{db}/{path}.json'
    file = cache / f'{name}.json'
    if '--fetch' in sys.argv[2:] and not file.exists():
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '20', '-o', str(file), url], check=True)
    raw = file.read_bytes()
    sources[name] = dict(url=url, sha256=hashlib.sha256(raw).hexdigest())
    return json.loads(raw)

prof_d = fetch('profiles_D_hl', f'profiles/{hl}/D/01_009_00_000_0000')
prof_a = fetch('profiles_A_hl', f'profiles/{hl}/A/01_009_00_000_0000')
ticket_d = fetch('tickets_D_hl', f'tickets/{hl}/D/01_009_00_000_0000')
bao = fetch('profiles_D_hc', f'profiles/{hc}/D/01_004_00_000_0000')
f = ['registered_voters','ballots_cast','valid_votes','invalid_votes']
u = ['votable_population','vote_ticket','valid_ticket','invalid_ticket']
with (here/'nccu-town-votes.csv').open(encoding='utf-8') as h:
    nccu = list(csv.DictReader(h))
def rkey(r):
    return r['town'], int(r['ballot']), int(r['votes'])
js = """const fs=require('fs'),l=require('./history-local.js');
const f=async u=>{const p=u.split('?')[0];return {ok:fs.existsSync(p),json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
(async()=>{const s=await l.load(1998,f);console.log(JSON.stringify({contests:s.contests,by:await l.loadCouncilTownArchive(s,f)}));})().catch(e=>{console.error(e);process.exit(1)});"""
bl = json.loads(subprocess.check_output(['node','-e',js], cwd=root, text=True))
active = {c['contest_id']:c for c in bl['contests']}
report = {}
wan = [88,48,39,9]
for d in (6,7):
    cid = f'1998-council:花莲县:plains:第{d}选举区'
    contest = active[cid]
    n = [a for a in nccu if int(a['district']) == d]
    by = bl['by'][cid]
    target = [(a['town_official'],int(a['ballot_number']),a['votes']) for a in by['rows']]
    assert len({(a['town'],a['ballot']) for a in n}) == len(n) == len(target) == (45 if d==6 else 28)
    assert Counter(map(rkey,n)) == Counter(target)
    v = Counter()
    for a in n:
        v[a['town']]+=int(a['votes'])
    for a in n:
        pct = Decimal(a['vote_share'].rstrip('%'))
        assert (Decimal(100*int(a['votes']))/v[a['town']]).quantize(Decimal('.01'), rounding=ROUND_HALF_UP) == pct
    assert sum(v.values()) == contest['valid_votes']
    g = f'01_009_0{d}_000_0000'
    rsum = [sum(a[k] for a in prof_d[g]) for k in u]
    ap = next(x for x in prof_a['01_009_00_000_0000'] if int(x['area_code']) == d)
    total = [ap[k] for k in u]
    assert total == [contest[k] for k in f]
    assert [sum(a[k] for a in by['town_profiles']) for k in f] == total
    delta = [a-b for a,b in zip(rsum,total)]
    assert delta == [(-1 if d==6 else 1)*x for x in wan]
    assert all(a['area_name']!='萬榮鄉' for a in ticket_d[g])
    assert sum(a['ticket_num'] for a in ticket_d[g]) == total[2] - (wan[2] if d==6 else 0)
    report[str(d)] = dict(contest_id=cid, raw_web_group=g, direct_town_sum=rsum, official_district=total,
                          direct_town_sum_minus_district=delta, nccu_town_valid_votes=dict(v),
                          nccu_candidate_town_rows=len(n), runtime_scope_names=contest['scope_names'])
wb = next(x for x in prof_d['01_009_07_000_0000'] if x['area_name']=='萬榮鄉')
assert [wb[k] for k in u] == wan and wb['ris_dept_code']=='120' and wb['dept_code']=='009'
assert [int(a['votes']) for a in nccu if a['town']=='萬榮鄉'] == [7,15,0,1,1,4,6,2,3]
p = next(x for x in bao['01_004_11_000_0000'] if x['area_name']=='寶山鄉')
assert [p[k] for k in u] == [6,7,5,2]
print(json.dumps(dict(baseline=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
 fields=f, sources=sources, nccu_sources={
   '6':'https://vote.nccu.edu.tw/cec/vote31.asp?pass1=O9AA%40J%3E%3A9%3D8%3E888888',
   '7':'https://vote.nccu.edu.tw/cec/vote31.asp?pass1=O9AA%40J%3E%3A9%3D8%3F888888'},
 districts=report, wanrong=dict(cec_profile_group=wb['area_code'],cec_ticket_group=None,
    nccu_candidate_vote_group=6,department=wb['dept_code'],ris_department=wb['ris_dept_code'],counts=wan),
 baoshang=dict(known_conflict_task='5404403b7f47ff179ee5a9a5',raw_counts=[p[k] for k in u],
     warning='7 votes cast exceeds 6 registered; do not adopt denominator')), ensure_ascii=False, indent=2))
