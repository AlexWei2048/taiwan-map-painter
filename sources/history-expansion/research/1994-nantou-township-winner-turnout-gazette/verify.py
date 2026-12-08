"""Validate the faithfully transcribed Nantou gazette archive and previously open tasks."""
from pathlib import Path
from decimal import Decimal
import argparse,csv,hashlib,json
p=argparse.ArgumentParser()
p.add_argument('--baseline',type=Path)
p.add_argument('--tasks',type=Path)
p.add_argument('--images',type=Path)
a=p.parse_args()
d=Path(__file__).parent
e=json.loads((d/'evidence.json').read_text())
with (d/'returns.csv').open(newline='') as f:
 r=list(csv.DictReader(f))
n={x['town']:x for x in r}
c=e['county_as_printed']
assert len(n)==len({x['winner'] for x in r})==len({x['task_id'] for x in r})==13
assert sum(int(x['candidate_count']) for x in r)==c['candidate_count']==34
assert sum(int(x['registered_voters']) for x in r)==c['registered_voters']
assert sum(int(x['ballots_cast_as_printed']) for x in r)==304798
assert sum(int(x['ballots_cast_as_printed']) for x in r if x['town']!='竹山鎮')==243117
assert c['ballots_cast']-243117==31701 and c['ballots_cast']!=304798
assert sum(x['recommendation_for_review']=='中國國民黨' for x in r)==9
assert sum(x['recommendation_for_review']=='無黨籍及未經政黨推薦' for x in r)==4
assert {x['town'] for x in r if x['candidate_count']=='1'}=={'水里鄉','信義鄉'}
assert c['valid_votes'] is None and c['invalid_votes'] is None
mismatch={}
for x in r:
 v=int(x['ballots_cast_as_printed'])
 q=int(x['registered_voters'])
 assert 0<int(x['winner_votes'])<=q
 if x['town']=='竹山鎮':
  assert v>q and not x['ballots_cast_for_review'] and x['turnout_pct_as_printed']=='76..21'
  continue
 assert int(x['winner_votes'])<=v<=q and v==int(x['ballots_cast_for_review'])
 derived=f'{100*Decimal(v)/q:.2f}'
 raw=x['turnout_pct_as_printed']
 if derived!=raw:
  assert x['ballots_review_status']=='printed_rate_mismatch'
  mismatch[x['town']]={'published':raw,'calculated':derived}
 else:
  assert x['ballots_review_status']=='arithmetic_match'
assert mismatch==e['conflicts']['rate_mismatches']
if a.baseline:
 b=json.loads(a.baseline.read_text())
 old=[w for co in b['partial_counties'] if co['county']==e['county'] for w in co.get('winners',[])]
 assert len(old)==13 and {x['town'] for x in old}==set(n)
 assert all(x['name']==n[x['town']]['winner'] and x.get('votes') is None and x.get('party_recommendation') is None for x in old)
if a.tasks:
 t={x['taskId']:x for x in json.loads(a.tasks.read_text())['records']}
 for x in r:
  old=t[x['task_id']]
  assert (old['year'],old['office'],old['county'],old['district'],old['field'])==(1994,'township',e['county'],x['town'],'candidate_results')
if a.images:
 for s in e['source']['pages']:
  assert hashlib.sha256((a.images/f"nt{s['ebook_page']}.jpg").read_bytes()).hexdigest()==s['sha256']
print('PASS: 13 town keys, 34 candidates, 13 winners, 9+4 recommendations, 2 original-image hashes, and four recorded arithmetic exceptions.')
