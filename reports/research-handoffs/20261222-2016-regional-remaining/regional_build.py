import csv,collections as C,hashlib,json,re,sys,unicodedata
from pathlib import Path
from opencc import OpenCC
root,src,out=map(Path,sys.argv[1:4]);load=lambda p:json.loads((root/p).read_text())
read=lambda p:json.loads(p.read_text())
conv=OpenCC('t2s').convert
def norm(s):return re.sub(r'[\s・·．‧\u3000.]+','',unicodedata.normalize('NFKC',conv(s))).casefold()
q=read(src/'review.json')['regional']
source=[{'path':f,'url':u,'gitBlob':g,'sha256':h,'size':s} for b,f,u,g,h,s in read(src/'source.json') if b=='regional']
def rows(k):
 v=next(x for x in source if x['path']==k)
 b=(src/f'regional/{k}.csv').read_bytes();assert len(b)==v['size'] and hashlib.sha256(b).hexdigest()==v['sha256']
 return csv.reader(b.decode('utf-8-sig').splitlines())
base=load('assets/map-base.json')
counties={x['id']:x['name'] for x in base['counties']}
towns={x['id']:x['name'] for x in base['towns']}
rawnames={tuple(r[:5]):r[5] for r in rows('elbase')}
P={tuple(r[:5]):[int(r[i]) for i in (9,8,6,7)] for r in rows('elprof') if r[5]=='0' and r[3]!='000' and r[4]!='0000'}
V=C.defaultdict(dict)
for r in rows('elctks'):
 if r[5]=='0' and tuple(r[:5]) in P: V[tuple(r[:5])][r[6]]=int(r[7])
formal=load('assets/history-legislative-2016.json')
formalc={f['candidacy_id']:f for f in formal['candidacies'] if ':regional:' in f['candidacy_id']}
C_by=C.defaultdict(dict)
for row in rows('elcand'):
 c0=row[0]+row[1]; d=row[2]; county=counties[c0]; district=f'{county}第{d}选区'; n=row[5]
 r=[f for f in formalc.values() if f['contest_id']==f'legislative:2016:regional:{county}:{district}' and str(f['ballot_number'])==n]
 assert len(r)==1,(c0,d,n,row[6],r)
 r=r[0]
 assert norm(row[6])==norm(r['candidate_name']) or (row[6],r['candidate_name']) in set(),(c0,d,n,row[6],r['candidate_name'])
 assert bool(r['elected_official'])==(row[14].strip()=='*'),(c0,d,n,r,row[14])
 C_by[c0][d,n]={'id':r['candidacy_id'],'number':n,'name':r['candidate_name'],'nameOfficial':row[6],'party':r['party_name'],'officialElected':bool(r['elected_official']),'listBallot':False,'candidacyRef':r['candidacy_id'],'districtCode':d}
counts={}; st=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for code,county in counties.items():
 p=q[code]
 if p['alreadyPresent'] or p['blocking']:continue
 party=load(f'assets/village-elections/2016-legislative-party/{code}.json')
 ph={(u['townCode'],u['id'].split(':')[-1],u['nameOfficial']):u for u in party['units']}
 units=[]; hold=[]
 for k in sorted(v for v in P if v[0]+v[1]==code):
  n=rawnames[k];tc=code+k[3]; u=ph.get((tc,k[4],n));d=k[2];name=u['name'] if u else conv(n)
  source_code=u.get('sourceCode') if u is not None else None
  members=u.get('memberSourceCodes') if u is not None else []
  kind=u['unitType'] if u is not None else 'unresolved'
  num=list(V[k])
  assert set(num)=={n for dd,n in C_by[code] if dd==d} and sum(V[k].values())==P[k][2]
  units.append(dict(id=':'.join(k),county=county,countyOfficial=rawnames[k[:2]+('00','000','0000')],countyCode=code,town=towns[tc],townOfficial=rawnames[k[:4]+('0000',)],townCode=tc,name=name,nameOfficial=n,sourceCode=source_code,originalReportingCode=k[4],districtCode=d,unitType=kind,memberSourceCodes=members,statistics=dict(zip(st,P[k])),votes=[[C_by[code][d,n]['id'],V[k][n]] for n in sorted(num,key=int)],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 assert len(units)==p['publishedVillageRows']
 data={'schemaVersion':1,'year':2016,'nature':'regular','electionDate':'2016-01-16','office':'legislative','ballot':'regional','countyCode':code,'county':county,'mapRenderable':False,'candidates':list(C_by[code].values()),'units':units,'provenance':[{'url':x['url'],'sha256':x['sha256'],'access':'record','delivery':'official_electronic_source_mirror_hash_pinned','archiveMember':x['path']+'.csv'} for x in source],'verification':{'source':'official_structured_village_as_published','sameDayScopeCrossReference':'2016 party official village returns','parentChecks':p['checks'],'nccu':'unchecked_independent_village_table','taiwanvotes':'same-source-not-yet-replayed'}}
 (out/(code+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
 counts[code]=dict(units=len(units),voteCells=sum(len(u['votes']) for u in units),statistics=4*len(units),checks=p['checks'],byType=dict(C.Counter(u['unitType'] for u in units)))
(out/'provisional-scope.json').write_text(json.dumps(counts,ensure_ascii=False,indent=2)+'\n')
print(len(counts),{f:sum(x[f] for x in counts.values()) for f in ('units','voteCells','statistics','checks')})
