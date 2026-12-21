"""Replay independently printed ODS and national archive; no boundary or poll-location inference."""
import sys,csv,collections,json,hashlib,re,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
d=Path(sys.argv[1])
read=lambda p:json.loads((Path(sys.argv[2])/p).read_bytes())
nat={p:hashlib.sha256((d/(p+'.csv')).read_bytes()).hexdigest() for p in ('elbase','elcand','elctks','elprof')}
def rows(p):
 with (d/(p+'.csv')).open(encoding='utf-8-sig') as f:
  return [r for row in csv.reader(f) if (r:=[s.lstrip("'") for s in row])[:3]==['67','000','00']]
z=Path('mayor.pdf')
sha=hashlib.sha256(z.read_bytes()).hexdigest()
assert sha=='63d9229ba9c13ab1f741e07582969117a00c22d5867b7d75a3fc577ec31dc793'
pages=Path('mayor.txt').read_text().split('\f')[:47]
assert len(pages)==47 and all('臺南市市長選舉候選人在各投開票所得票數一覽表' in p for p in pages)
names=[a[6] for a in sorted(rows('elcand'),key=lambda a:int(a[5]))]
assert names==['黃偉哲','高思博','林義豐','許忠信','陳永和','蘇煥智']
roster={tuple(a[:5]):a[5] for a in rows('elbase')};V=collections.defaultdict(dict);S={}
for a in rows('elctks'):
 k=tuple(a[:6]);i=int(a[6]);assert i not in V[k];V[k][i]=int(a[7])
for a in rows('elprof'):
 k=tuple(a[:6]);assert k not in S;S[k]=[int(a[i]) for i in (9,8,6,7)]
assert S.keys()==V.keys()
values={k:[*[V[k][i] for i in range(1,7)],*v] for k,v in S.items()}
city=('67','000','00','000','0000','0')
natStations={int(k[-1]):(k,v) for k,v in values.items() if k[5]!='0'}
assert len(natStations)==len([k for k in values if k[5]!='0'])
printed={};otherTotals=[];gaps=[]
row=re.compile(r'^\s*(.*?)\s+(\d{4})\s+((?:[\d,]+\s+){12}[\d,]+)\s+([0-9]+\.[0-9]+)\s*$')
for i,p in enumerate(pages,1):
 for li,line in enumerate(p.splitlines(),1):
  m=row.match(line)
  if not m:continue
  pref,st,t,_=m.groups()
  st=int(st); assert st not in printed and st in natStations,(i,li,st)
  n=list(map(int,t.replace(',','').split()))
  v=[*n[:6],n[12],n[8],n[6],n[7]]
  assert sum(v[:6])==v[8] and v[8]+v[9]==v[7]<=v[6],(i,li,n)
  source,archiveValues=natStations[st]
  if v!=archiveValues:raise ValueError((i,li,st,v,archiveValues))
  name=roster[source[:5]]
  official=re.sub(r'\s+','',pref)
  if not official.endswith(name):gaps.append([i,li,st,official,name])
  printed[st]=v
missing=sorted(set(natStations)-set(printed))
if missing: raise ValueError(('missing',missing))
roll=lambda x:[sum(y[i] for y in x) for i in range(10)]
for check,parent in [(lambda k:k[-1]!='0',lambda k:k[:5]+('0',)),(lambda k:k[-1]=='0' and k[-2]!='0000',lambda k:k[:4]+('0000','0')),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:city)]:
 by=collections.defaultdict(list)
 for k,v in values.items():
  if check(k):by[parent(k)].append(v)
 assert all(roll(v)==values[k] for k,v in by.items())
profile=read('assets/history-local-2018.json')
county='台南市';cid='2018-mayor:台南市:regional:台南市'
columns=['registered_voters','ballots_cast','valid_votes','invalid_votes']
formal=next(x for x in profile['contests'] if x['contest_id']==cid)
cands=sorted([x for x in profile['candidacies'] if x['contest_id']==cid],key=lambda x:int(x['ballot_number']))
assert [x['candidate_name_official'] for x in cands]==names
assert [*[x['votes'] for x in cands],*[formal[c] for c in columns]]==values[city]
base={x['id']:x['name'] for x in read('assets/map-base.json')['towns'] if x['county']==county}
units=[];townKeys=[]
for k,name in sorted(roster.items()):
 if k[3]=='000':continue
 tid='67000'+k[3];assert tid in base
 if k[4]=='0000':
  row=next(x for x in profile['townProfiles'] if x['office']=='mayor' and x['county']==county and x['town']==base[tid])
  t=sorted([x for x in profile['rows'] if x['type']=='mayor' and x['level']=='town' and x['county']==county and x['town']==base[tid]],key=lambda x:int(x['number']))
  assert values[k+('0',)]==[ *[x['votes'] for x in t],*[row[c] for c in columns]],(tid,name)
  townKeys.append(tid)
 else:units.append({'sourceCode':''.join(k),'townCode':tid,'town':base[tid],'townOfficial':roster[k[:4]+('0000',)],'officialName':name,'values':values[k+('0',)]})
assert len(townKeys)==37
out={'electionDate':'2018-11-24','city':'台南市','originalPDF':{'url':'https://web.cec.gov.tw/api/file/6b7eab34-4283-4a00-b388-948044aa7850.pdf','sha256':sha},'nationalMemberHashes':nat,'candidateOrder':names,'officialStations':len(printed),'stationNumericFields':len(printed)*10,'officialVillageGroups':len(units),'officialTownAndCityNumericFields':38*10,'total':values[city],'printedNameVariants':gaps,'otherOfficialTotals':otherTotals,'villages':units}
Path('verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:v if k not in ('printedNameVariants','villages') else len(v) for k,v in out.items()})
print('variants',gaps[:20])
