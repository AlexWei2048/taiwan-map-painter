"""Apply reviewed PR 361, preserving candidate rows and previous evidence."""
import copy,csv,hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
D=ROOT/'sources/history-expansion/integration/20261207-2026-turnout'
A=ROOT/'assets/history-2026.json'
M=ROOT/'assets/history-2026-availability.json'
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
raw=A.read_bytes()
old=json.loads(raw)
m=json.loads(M.read_bytes())
assert hashlib.sha256(raw).hexdigest()==m['sha256']
assert old['year']==2026 and len(old['contests'])==447
if 'officialMayorTownshipOverview20261207' in old['provenance']:
    raise SystemExit('Already applied; no changes.')
data=copy.deepcopy(old)
src=json.loads((D/'sources.json').read_bytes())
sources={s['file']:s for s in src['sources']}
rows=list(csv.DictReader((D/'turnout-evidence.csv').open(encoding='utf-8',newline='')))
assert len(rows)==129
seen=set()
prior=[]
corrections=[]
for r in rows:
    office,level,id,county,town=(r[k] for k in ('office','level','contest_id','county','town'))
    key=(office,level,id,town)
    assert key not in seen,key
    seen.add(key)
    townrow=office=='mayor' and level=='town'
    matches=[x for x in data['townProfiles'] if (x['office'],x['county'],x['town'])==(office,county,town)] if townrow else [x for x in data['contests'] if x['contest_id']==id]
    assert len(matches)==1,key
    x=matches[0]
    nums=tuple(int(r[k]) for k in fields)
    n,b,v,i=nums
    assert 0<=v<=b<=n and b==v+i and abs(100*b/n-float(r['turnout_percent_literal']))<=0.0051,key
    votes=sum(int(c['votes']) for c in data['rows'] if c['type']==office and c['county']==county and (c['level']=='county' if level=='county' else c['level']=='town' and c['town']==town))
    assert votes==v,key
    before=tuple(x[k] for k in fields)
    if before!=nums:
        assert id=='township:09007:09007040' and before==(1317,889,881,8) and nums==(1317,895,881,14),key
        corrections.append({'key':key,'old':before,'new':nums})
    source=sources[r['source_file']]
    assert source['office']==office and source['county']==county,key
    prior.append({'key':key,'old':before,'previousEvidence':{k:copy.deepcopy(x.get(k)) for k in ('source_url','source_date','profile_status','pending_official_table','turnout_source_url','turnout_source_date','turnout_method','registered_voters_source','turnout_source') if k in x}})
    x.update(dict(zip(fields,nums)))
    if townrow:
        x.update(profile_status='official_cec_counting_overview',source_url=source['url'],source_date='2026-12-04',retrieved_on='2026-12-07',pending_official_table=False,turnout_source_url=source['url'],turnout_source_date='2026-12-04',turnout_method='direct_official_counting_overview')
    else:
        x['turnout_source']={'kind':'official_cec_counting_overview','url':source['url'],'sourceDate':'2026-12-04','retrievedOn':'2026-12-07','sourceTimeLiteral':src['sourceTimeLiteral'],'pendingOfficialTable':False,'verifiedAgainst':['existing_registered_voters','candidate_valid_votes','valid_plus_invalid'],'sha256':source['sha256']}
assert len(corrections)==1
for c in data['contests']:
    if c['election_id']!='2026-mayor':continue
    towns=[x for x in data['townProfiles'] if x['office']=='mayor' and x['county']==c['county_name']]
    if towns:
        assert all(sum(t[k] for t in towns)==c[k] for k in fields),c['county_name']
for k in ('rows','candidacies','elections','countyElectorateProfiles'):
    assert old[k]==data[k],k
assert len(old['townProfiles'])==len(data['townProfiles']) and len(old['contests'])==len(data['contests'])
data['provenance']['officialMayorTownshipOverview20261207']={'researchPR':361,'researchCommit':'26a8efa5e92bbb5239ac8cdcdb42e3c7e2f36d45','sourceTimeLiteral':src['sourceTimeLiteral'],'sourceRows':129,'sourceOnly':128,'corrections':corrections,'previousEvidence':prior,'sourceFiles':src['sources'],'notes':'Inherited original source hashes from research PR; revalidated row keys, candidate totals and turnout. Not a formal winner proclamation.'}
def dump(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
dump(A,data)
m['sha256']=hashlib.sha256(A.read_bytes()).hexdigest()
dump(M,m)
print(json.dumps({'verified_rows':len(seen),'corrections':corrections,'candidate_rows_unchanged':len(data['rows'])},ensure_ascii=False))
