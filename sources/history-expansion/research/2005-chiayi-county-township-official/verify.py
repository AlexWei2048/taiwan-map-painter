"""Run at project root, optionally passing the original election report PDF."""
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
import csv
import hashlib
import json
from pathlib import Path
import sys

here=Path(__file__).parent
meta=json.loads((here/'source.json').read_text())
if len(sys.argv)>1:
    with open(sys.argv[1],'rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==meta['sha256']
def rows(fname):
    with (here/fname).open() as f:
        return list(csv.DictReader(f,delimiter='\t'))
raw=json.loads(Path('assets/history-local-2005.json').read_text())
cont={c['district_name_official']:c for c in raw['contests'] if c['election_id']=='2005-township' and c['county_id']=='嘉义县'}
assert set(meta['legal']['one_seat_each'])==set(cont) and len(cont)==18
assert all(c['seats']==1 and c['election_date']==meta['date'] for c in cont.values())
town_by_id={c['contest_id']:t for t,c in cont.items()}
prod={(town_by_id[r['contest_id']],r['ballot_number']):r for r in raw['candidacies'] if r['contest_id'] in town_by_id}
seen=set()
by=defaultdict(list)
variant=[]
for r in rows('candidates.tsv'):
    k=r['town'],r['ballot']
    assert k not in seen and int(r['page']) in meta['candidates']['pdf_pages']
    seen.add(k)
    p=prod[k]
    assert (int(r['votes']),r['gender'],r['elected']=='是')==(p['votes'],p['gender'],p['elected_official']), r
    if r['nomination']:
        assert r['nomination']==p['party_name_official'], r
    if r['name']!=p['candidate_name_official']:
        variant.append((k,r['name'],p['candidate_name_official']))
    by[r['town']].append(r)
assert len(seen)==len(prod)==34 and seen==set(prod)
assert not variant, variant
winners = {(t,n,g,party or '',votes) for t,n,g,party,votes in meta['winners']['rows']}
assert len(winners)==18
assert winners=={(r['town'],r['name'],r['gender'],r['nomination'],int(r['votes'])) for rs in by.values() for r in rs if r['elected']=='是'}
assert Counter(r['nomination'] for rs in by.values() for r in rs)=={'中國國民黨':7,'民主進步黨':13,'':14}
profiles=rows('profiles.tsv')
stat=('registered_voters','ballots_cast','valid_votes','invalid_votes')
sums=Counter()
pctdiff=[]
for row in profiles[1:]:
    t=row['town']
    p=cont[t]
    vals=[int(row[k]) for k in stat]
    assert vals==[p[k] for k in stat], (row,p)
    reg,cast,valid,invalid=vals
    assert reg>=cast==valid+invalid and sum(int(r['votes']) for r in by[t])==valid
    for sex,sfx in (('男','male'),('女','female')):
        m=[r for r in by[t] if r['gender']==sex]
        assert len(m)==int(row['candidate_'+sfx])
        assert sum(r['elected']=='是' for r in m)==int(row['elected_'+sfx])
    printed=Decimal(row['turnout'])
    recomputed=(Decimal(100*cast)/reg).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
    if printed!=recomputed:pctdiff.append((t,str(printed),str(recomputed)))
    for k in row:
        if k not in ('town','turnout'):sums[k]+=int(row[k])
assert len(profiles)==19 and {r['town'] for r in profiles[1:]}==set(cont)
assert all(str(total)==profiles[0][k] for k,total in sums.items())
z=meta['incumbency_aggregate']
inc=Counter(r['incumbent_at_election'] for r in prod.values())
assert inc=={True:z['incumbents'],False:z['non_incumbents']},inc
assert not pctdiff, pctdiff
print('Validated',len(seen),len(cont),dict(sums),inc)
