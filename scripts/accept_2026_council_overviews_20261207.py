#!/usr/bin/env python3
"""Apply PR 358 turnout evidence only; preserve every vote and previous source.
Run on the latest integration base after PR 364 to avoid overwriting its data."""
import copy, hashlib, json
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'assets/history-2026.json'
M=ROOT/'assets/history-2026-availability.json'
E=ROOT/'sources/history-expansion/integration/20261207-council-turnout/district-turnout.json'
KEY='officialCouncilOverview20261207'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
raw=A.read_bytes()
old=json.loads(raw)
manifest=json.loads(M.read_bytes())
assert hashlib.sha256(raw).hexdigest()==manifest['sha256']
assert old['year']==2026 and len(old['contests'])==447
if KEY in old['provenance']:
    raise SystemExit('Already applied; no changes.')
d=copy.deepcopy(old)
ev=json.loads(E.read_bytes())
known={x['contest_id']:x for x in d['contests'] if x['election_id']=='2026-council'}
pending={k for k,x in known.items() if x.get('turnout_source',{}).get('pendingOfficialTable') is True}
src={s['countyCode']:s for s in ev['sources']}
assert len(src)==17 and len(ev['rows'])==161
assert pending=={r[0] for r in ev['rows']} and len(pending)==161
assert all(k in known and k not in pending for k in ev['alreadyOfficialContestIds'])
candidates=defaultdict(list)
for x in d['candidacies']:
    if x['contest_id'] in known:
        candidates[x['contest_id']].append(x)
previous=[]
totals=[0]*4
for k,label,n,b,v,i,pct,sv,count in ev['rows']:
    x=known[k]
    s=src[k.split(':')[1]]
    assert x['county_name']==s['county']
    assert n>=b==v+i and min(v,i)>=0 and n>0
    assert (Decimal(100*b)/n).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(pct)
    assert tuple(x[f] for f in FIELDS)==(n,b,v,i)
    a=candidates[k]
    assert len(a)==len({c['ballot_number'] for c in a})==count
    assert sum(c['votes'] for c in a)==sv==v
    previous.append({'contest_id':k,'previousTurnoutSource':copy.deepcopy(x['turnout_source'])})
    x['turnout_source']={'kind':'official_cec_counting_overview','url':s['url'],'sourceDate':'2026-12-04','retrievedOn':'2026-12-07','sourceTimeLiteral':s['sourceTimeRaw'],'pendingOfficialTable':False,'sha256':s['sha256'],'verifiedAgainst':['existing_registered_voters','candidate_valid_votes','valid_plus_invalid','published_turnout_rate']}
    totals=[a+b for a,b in zip(totals,(n,b,v,i))]
assert dict(zip(FIELDS,totals))==ev['evidenceRowTotals']
assert not any(x.get('turnout_source',{}).get('pendingOfficialTable') for x in known.values())
# The only contest edits are the reviewed source objects.
for before,after in zip(old['contests'],d['contests']):
    assert before['contest_id']==after['contest_id']
    assert {k:v for k,v in before.items() if k!='turnout_source'}=={k:v for k,v in after.items() if k!='turnout_source'}
    if before['contest_id'] not in pending:
        assert before==after
for k in old:
    if k not in ('contests','provenance'):
        assert old[k]==d[k]
d['provenance'][KEY]={'researchPR':358,'researchCommit':'8ac96f94625942fc3bdf965fad70e5234432b466','sourceRows':161,'sourceFiles':ev['sources'],'previousEvidence':previous,'note':'Source-only correction; archived hashes inherited from research PR. No candidate, vote, boundary, or publication status changes.'}
def dump(p,o):
    p.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
dump(A,d)
manifest['sha256']=hashlib.sha256(A.read_bytes()).hexdigest()
dump(M,manifest)
print(json.dumps({'verified':len(pending),'candidate_rows_unchanged':len(d['candidacies']),'totals':dict(zip(FIELDS,totals))},ensure_ascii=False))
