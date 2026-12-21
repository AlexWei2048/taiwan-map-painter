from pathlib import Path
from collections import Counter
from hashlib import sha256
from osgeo import ogr
import json,sys
ogr.UseExceptions()
def read(p):return json.loads(Path(p).read_bytes())
def sha(p):return sha256(Path(p).read_bytes()).hexdigest()
root=Path(sys.argv[1]); vote=root/'assets/historical-by-election-returns/2010-chiayi-d2-village-results.json'
ref='chiayi-county-10012.json'; towns='chiayi-county-towns-10012.json'; scope='chiayi-d2-scope.pdf'
expected={ref:'0cd8adebbf5a8bbd90d178181368bd82d80cedaa1fd728e7d256d7c13ab4cebd',towns:'47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4',scope:'82e32c7fbf42c6db2b17416f9154de0c6922c53610caf5062d4cef2ca4b98312'}
assert all(sha(f)==h for f,h in expected.items())
d=read(vote);assert d['contestId']=='by:legislative:2010-02-27:嘉義县:2' and len(d['units'])==178
t={a['properties']['id']:a['properties']['name'] for g in read(towns)['objects'].values() for a in g['geometries']}
q={(u['townNameAsPrinted'],u['villageNameAsPrinted']):u for u in d['units']}
K=('electorate','ballots','valid','invalid')
counts=Counter(a[0] for a in q)
assert len(q)==178 and len(counts)==10
assert all(sum(x['ballotVotes'])==x['turnout']['valid'] and x['turnout']['valid']+x['turnout']['invalid']==x['turnout']['ballots']<=x['turnout']['electorate'] for x in q.values())
assert [sum(a['ballotVotes'][i] for a in q.values()) for i in range(2)]==d['total']['votes']
assert {k:sum(a['turnout'][k] for a in q.values()) for k in K}==d['total']['turnout']
ds=ogr.Open(ref); maps={}; invalid=[]; extras=[]; n=0
for f in ds.GetLayer():
 p=f.items(); n+=1
 if p['town'] not in t or t[p['town']] not in counts:continue
 k=t[p['town']],p['name']
 assert p['id'].startswith(p['town']) and p['id'].startswith('10010')
 if k not in q:extras.append([*k,p['id']]);continue
 assert k not in maps and not any(v==p['id'] for v in maps.values())
 g=f.GetGeometryRef()
 if g is None or not g.IsValid() or g.GetArea()<=0:invalid.append([*k,p['id']]);continue
 maps[k]=p['id']
assert n==357
out={'date':'2010-02-27','mapDate':'2011-12','isElectionDayBoundary':False,'projectionAndBrowserPending':True,'shapeSHA256':expected,'formalSourceSHA256':sha(vote),'byTown':dict(counts),'validExactIdentity':[[*k,v] for k,v in sorted(maps.items())],'invalidExactIdentity':invalid,'unmatched':[list(k) for k in sorted(q.keys()-maps.keys())],'anachronisticOrVariantCandidates':extras,'assignment':'https://web.cec.gov.tw/api/file/fcf2a702-5456-45ab-b772-c439ec837734.pdf','fixedGeometry':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10010.json'}
Path('chiayi-county-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(len(maps),invalid,out['unmatched'])
