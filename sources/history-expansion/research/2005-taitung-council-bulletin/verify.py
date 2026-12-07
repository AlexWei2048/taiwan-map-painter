"""Reconcile gazette fields and NCCU town totals with runtime.
python3 verify.py /path/to/cache [--fetch] [--pdf-dir /path/to/6/pdfs]
"""
import csv
import hashlib
import json
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
root = here.parents[3]
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
def csvrows(name):
    with (here/name).open(encoding='utf-8') as h:
        return list(csv.DictReader(h))
if '--pdf-dir' in sys.argv:
    p = Path(sys.argv[sys.argv.index('--pdf-dir')+1])
    for r in json.loads((here/'sources.json').read_text()):
        assert hashlib.sha256((p/r['filename']).read_bytes()).hexdigest()==r['sha256'], r

js = """const fs=require('fs'),l=require('./history-local.js');
const f=async u=>{const p=u.split('?')[0];return {ok:fs.existsSync(p),json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
(async()=>{const s=await l.load(2005,f);console.log(JSON.stringify({contests:s.contests,candidacies:s.candidacies,by:await l.loadCouncilTownArchive(s,f)}));})().catch(e=>{console.error(e);process.exit(1)});"""
rt=json.loads(subprocess.check_output(['node','-e',js],cwd=root,text=True))
contests={c['contest_id']:c for c in rt['contests']}
td={n:c for n,c in ((c['district_number'],c) for c in contests.values()) if c['election_id']=='2005-council' and c['county_name']=='台东县'}
bykey={(n,int(p['ballot_number'])):p for n,c in td.items() for p in rt['candidacies'] if p['contest_id']==c['contest_id']}
roster=csvrows('bulletin-roster.csv')
a={}
affiliate=Counter()
roles=[]
variants=[]
for r in roster:
    key=(int(r['district']),int(r['ballot']))
    sig=tuple(v for k,v in r.items() if k!='sheet')
    if key in a:
        assert a[key]==sig, key
        continue
    a[key]=sig
    p=bykey[key]
    bn=r['printed_name']
    pn=p['candidate_name_official']
    if bn!=pn:
        assert key==(6,1) and bn.replace('·','‧')==pn, (bn,pn,key)
        variants.append(dict(id=p['candidacy_id'],gazette=bn,site=pn,note='middle dot transcribed as U+00B7; site uses U+2027'))
    assert r['printed_gender']==p['gender'],key
    raw=r['printed_party_affiliation']
    if raw:
        assert raw.replace('台','臺')==p['party_name_official'].replace('台','臺'),key
        affiliate['nonblank_matches_label']+=1
    else:
        affiliate['blank_not_proof_of_non_nomination']+=1
    if r['printed_council_role']:
        assert p['incumbent_at_election'] is True,key
        roles.append(dict(id=p['candidacy_id'],occupation=r['printed_council_role'],sheet=int(r['sheet'])))
assert len(roster)==71 and set(a)==set(bykey) and len(a)==61
f=['registered_voters','ballots_cast','valid_votes','invalid_votes']
u=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
stats=[
 ('tt_r','台东县','regional',1,'台东市','臺東市',[67223,43747,42972,775]),
 ('yl_r','云林县','regional',5,'台西乡','臺西鄉',[22122,15047,14723,324]),
 ('tt_m','台东县','mountain',12,'麻里乡','麻里鄉',[286,136,126,10]),
 ('tt_m','台东县','mountain',14,'台东市','臺東市',[725,402,385,17]),
]
url_base='https://db.cec.gov.tw/static/elections/data/profiles/ELC/T2/'
url_slots = {'tt_r':('T1','b7242ac7d8f160998b8e2d07293c9785','10_014'),
             'yl_r':('T1','b7242ac7d8f160998b8e2d07293c9785','10_009'),
             'tt_m':('T3','4a83969c983a6752ccebb1577daa7b11','10_014')}
source_docs={}
def get(key,level):
    t,h,county=url_slots[key]
    url=f'{url_base}{t}/{h}/{level}/{county}_00_000_0000.json'
    p=cache/f'{key}-{level}.json'
    if '--fetch' in sys.argv[2:] and not p.exists():
        subprocess.run(['curl','-fsSL','--max-time','20','--retry','2','-o',str(p),url],check=True)
    raw=p.read_bytes()
    source_docs[f'{key}-{level}']=dict(url=url,sha256=hashlib.sha256(raw).hexdigest())
    return json.loads(raw)
omitted=[]
for key,county,kind,n,town,official,value in stats:
    cid=f'2005-council:{county}:{kind}:第{n}选举区'
    code=url_slots[key][2]
    by=rt['by'][cid]
    d=get(key,'D')[f'{code}_{n:02d}_000_0000']
    matches=[x for x in get(key,'A')[f'{code}_00_000_0000'] if int(x['area_code'])==n]
    v=[contests[cid][k] for k in f]
    # Mis-keyed rows collide with district records. Retain the raw rows and demand both known vectors.
    assert len(matches)==4
    assert Counter(tuple(r[k] for k in u) for r in matches)==Counter({tuple(v):2,tuple(value):2})
    assert [a-sum(r[k] for r in d) for a,k in zip(v,u)]==value
    p=next(p for p in by['town_profiles'] if p['town']==town)
    assert [p[k] for k in f]==value
    assert sum(x['votes'] for x in by['rows'] if x['town']==town)==value[2]
    assert official not in [r['area_name'] for r in d]
    omitted.append(dict(contest_id=cid,town=town,source_town=official,existing_value=value,cec_district_total=v,
                        cec_d_towns=[r['area_name'] for r in d],raw_cec_a_collision=[dict(label=r['area_name'],dept_code=r['dept_code'],ris_dept_code=r['ris_dept_code'],values=[r[k] for k in u]) for r in matches],source_archive=p.get('source_url')))
votes=csvrows('nccu-town-votes.csv')
for key,n in [(('台东县',1),54),(('云林县',5),48)]:
    county,d=key
    cid=f'2005-council:{county}:regional:第{d}选举区'
    rows=[r for r in votes if r['county']==county and int(r['district'])==d]
    p=rt['by'][cid]
    def nv(r):return r['printed_town'].replace('臺','台'),int(r['ballot']),int(r['votes'])
    assert len(rows)==n and len(rows)==len({nv(r)[:2] for r in rows})
    assert Counter(nv(r) for r in rows)==Counter((r['town_official'].replace('臺','台'),int(r['ballot_number']),r['votes']) for r in p['rows'])
    v=Counter()
    for r in rows:v[r['printed_town'].replace('臺','台')]+=int(r['votes'])
    for r in rows:
        assert (Decimal(100*int(r['votes'])) /v[r['printed_town'].replace('臺','台')]).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(r['printed_share'].rstrip('%'))
print(json.dumps(dict(baseline=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
 printed_rows=71,unique_candidates=61,districts=14,gender_match=dict(Counter(v['gender'] for v in bykey.values())),
 affiliation=affiliate,positive_occupation_claims=roles,typographic_variants=variants,profile_fields=f,
 four_missing_direct_d_rows_not_missing_in_site=omitted,cec_sources=source_docs,nccu_candidate_town_rows=102),ensure_ascii=False,indent=2))
