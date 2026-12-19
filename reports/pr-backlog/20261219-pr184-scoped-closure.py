import csv,json,hashlib
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path
P=Path
def sha(p):return hashlib.sha256(P(p).read_bytes()).hexdigest()
def load(p):return json.loads(P(p).read_bytes())
def rows(p):return list(csv.DictReader(P(p).open()))
def rate(n,d):return str((Decimal(n)*100/d).quantize(Decimal(".01"),rounding=ROUND_HALF_UP))
pkg=load('research-package.json')
for f in pkg['files']: assert sha(f['path'])==f['sha256'],f['path']
assert sha('raw/official-accounting.pdf')==sha('cec.pdf')=='dcee37247dc407b648d378a523c15e493f11525d2d6dc70138fb814faf385bb0'
assert sha('runtime.json')==sha('live.json')
a,b=load('source.json'),load('runtime.json')
g=next(x for x in a['counties'] if x['county']=='高雄縣')
assert a['date']=='1994-01-29' and b['year']==1994
src={x['town']:x for x in g['districts']}
runtime={x['contest_id']:x for x in b['contests'] if x['contest_id'].startswith('1994-township:高雄县:regional:')}
people={x['candidacy_id']:x for x in b['candidacies']}
printed,persons=rows('town-accounting.csv'),rows('candidate-image-crosscheck.csv')
assert len(src)==len(runtime)==len(printed)==len({x['town'] for x in printed})==27
assert len(persons)==len({x['candidacy_id'] for x in persons})==66
for p in persons:
 v=people[p['candidacy_id']]
 assert int(p['votes'])==v['votes'] and (p['marked_elected']=='True')==v['elected_official'],p['candidacy_id']
 assert p['main_name']==v['candidate_name_official'],p['candidacy_id']
assert sum(p['marked_elected']=='True' for p in persons)==27
core=('registered_voters','ballots_cast','valid_votes','invalid_votes')
opt=('issued_not_cast','issued_ballots','unused_ballots')
dif=0
for r in printed:
 x,y=src[r['town']],runtime[r['contest_id']]
 assert r['town']==y['district_name_official'] and y['election_date']=='1994-01-29'
 n,c,v,j=[int(r[k]) for k in core]
 un,iss,u=[int(r[k]) for k in opt]
 assert c==v+j and iss==c+un and n==iss+u
 assert x['profile']==[n,c,v,j]==[y[k] for k in core]
 assert [x[k] for k in opt]==[un,iss,u]==[y[k] for k in opt]
 assert sum(int(p['votes']) for p in persons if p['town']==r['town'])==v
 assert rate(iss,n)==r['printed_turnout_pct'] and rate(c,n)==r['calc_cast_turnout_pct']
 dif+=rate(iss,n)!=rate(c,n)
assert dif==8
tot=[sum(int(r[k]) for r in printed) for k in core+opt]
assert tot==[753209,596289,582302,13987,32,596321,156888] and g['profile_totals']==tot[:4]
assert load('optional-accounting-intake.json')['countyControl']['asPrinted']['unused_ballots']==156889
print(json.dumps(dict(towns=27,coreFields=108,controls=81,previouslyAdopted=78,votes=66,winners=27,rateDenominatorDifferences=dif,originalUnusedCounty=156889,combinedUnusedTowns=156888,liveSha256=sha('live.json'),sourceSha256=sha('source.json'),evidenceFileCount=len(pkg['files'])),ensure_ascii=False))
