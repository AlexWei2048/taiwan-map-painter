"""Replay independently printed ODS and national archive; no boundary or poll-location inference."""
import sys,csv,collections,json,hashlib,re,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
d=Path(sys.argv[1])
read=lambda p:json.loads((Path(sys.argv[2])/p).read_bytes())
nat={p:hashlib.sha256((d/(p+'.csv')).read_bytes()).hexdigest() for p in ('elbase','elcand','elctks','elprof')}
def rows(p):
 with (d/(p+'.csv')).open(encoding='utf-8-sig') as f:
  return [r for row in csv.reader(f) if (r:=[s.lstrip("'") for s in row])[:3]==['64','000','00']]
n='urn:oasis:names:tc:opendocument:xmlns:table:1.0'
tp='urn:oasis:names:tc:opendocument:xmlns:text:1.0'
def oq(name):return '{'+n+'}'+name
z=Path('mayor.ods')
sha=hashlib.sha256(z.read_bytes()).hexdigest()
assert sha=='0c619b7952a5f0e4d83a0eef90c068aaa213c24a8b65be9d4ea3dc07e00c0a00'
r=ET.fromstring(zipfile.ZipFile(z).read('content.xml'))
tabs=list(r.iter(oq('table')));assert len(tabs)==1 and tabs[0].get(oq('name'))=='高雄市'
data=[]
for row in tabs[0].iter(oq('table-row')):
 a=[]
 for c in row:
  if c.tag not in {oq('table-cell'),oq('covered-table-cell')}:continue
  a.extend([' '.join(''.join(t.itertext()) for t in c.findall('{'+tp+'}p')).strip()]*min(15,int(c.get(oq('number-columns-repeated'),1))))
 data.append((a+['']*15)[:15])
assert data[0][0]=='107年高雄市市長選舉候選人在各投開票所得票數一覽表'
names=[a[6] for a in sorted(rows('elcand'),key=lambda a:int(a[5]))]
assert names==['韓國瑜','陳其邁','璩美鳳','蘇盈貴'] and all(t in line for t,line in zip(names,data[2][3:7]))
roster={tuple(a[:5]):a[5] for a in rows('elbase')};V=collections.defaultdict(dict);S={}
for a in rows('elctks'):
 k=tuple(a[:6]);i=int(a[6]);assert i not in V[k];V[k][i]=int(a[7])
for a in rows('elprof'):
 k=tuple(a[:6]);assert k not in S;S[k]=[int(a[i]) for i in (9,8,6,7)]
assert S.keys()==V.keys()
values={k:[*[V[k][i] for i in range(1,5)],*v] for k,v in S.items()}
city=('64','000','00','000','0000','0')
natStations={int(k[-1]):(k,v) for k,v in values.items() if k[5]!='0'}
assert len(natStations)==len([k for k in values if k[5]!='0'])
printed={}; printedTowns={}; otherTotals=[]; current=None; gaps=[]
for i,a in enumerate(data):
 def integer(x):return re.fullmatch(r'[0-9][0-9,]*',x) is not None
 if not all(integer(a[j]) for j in [3,4,5,6,7,8,9,13]):continue
 numbers=[int(a[j].replace(',','')) for j in [3,4,5,6,13,9,7,8]]
 assert sum(numbers[:4])==numbers[6] and numbers[6]+numbers[7]==numbers[5]<=numbers[4],(i,numbers)
 if integer(a[2]):
  s=int(a[2]);assert s not in printed and s in natStations,(i,s)
  k,v=natStations[s];assert v==numbers,(s,v,numbers)
  nTown=roster[k[:4]+('0000',)];nVillage=roster[k[:5]]
  if current!=nTown or a[1]!=nVillage:gaps.append([i+1,s,current,nTown,a[1],nVillage])
  printed[s]=v
 elif re.fullmatch(r'.+區',a[0]):
  current=a[0];assert current not in printedTowns;printedTowns[current]=numbers
 else:otherTotals.append([i+1,a[0],numbers])
assert printed.keys()==natStations.keys()
roll=lambda x:[sum(y[i] for y in x) for i in range(8)]
for check,parent in [(lambda k:k[-1]!='0',lambda k:k[:5]+('0',)),(lambda k:k[-1]=='0' and k[-2]!='0000',lambda k:k[:4]+('0000','0')),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:city)]:
 by=collections.defaultdict(list)
 for k,v in values.items():
  if check(k):by[parent(k)].append(v)
 assert all(roll(v)==values[k] for k,v in by.items())
profile=read('assets/history-local-2018.json')
county='高雄市';cid='2018-mayor:高雄市:regional:高雄市'
columns=['registered_voters','ballots_cast','valid_votes','invalid_votes']
formal=next(x for x in profile['contests'] if x['contest_id']==cid)
cands=sorted([x for x in profile['candidacies'] if x['contest_id']==cid],key=lambda x:int(x['ballot_number']))
assert [x['candidate_name_official'] for x in cands]==names
assert [*[x['votes'] for x in cands],*[formal[c] for c in columns]]==values[city]
base={x['id']:x['name'] for x in read('assets/map-base.json')['towns'] if x['county']==county}
units=[];townKeys=[]
for k,name in sorted(roster.items()):
 if k[3]=='000':continue
 tid='64000'+k[3];assert tid in base
 if k[4]=='0000':
  row=next(x for x in profile['townProfiles'] if x['office']=='mayor' and x['county']==county and x['town']==base[tid])
  t=sorted([x for x in profile['rows'] if x['type']=='mayor' and x['level']=='town' and x['county']==county and x['town']==base[tid]],key=lambda x:int(x['number']))
  assert printedTowns[name]==values[k+('0',)]==[ *[x['votes'] for x in t],*[row[c] for c in columns]],(tid,name)
  townKeys.append(tid)
 else:units.append({'sourceCode':''.join(k),'townCode':tid,'town':base[tid],'townOfficial':roster[k[:4]+('0000',)],'officialName':name,'values':values[k+('0',)]})
assert len(townKeys)==38
out={'electionDate':'2018-11-24','city':'高雄市','originalODS':{'url':'https://web.cec.gov.tw/api/file/a5ca295b-3a6c-41d2-afc5-4dcfab39dde4.ods','sha256':sha},'nationalMemberHashes':nat,'candidateOrder':names,'officialStations':len(printed),'stationNumericFields':len(printed)*8,'officialVillageGroups':len(units),'officialTownAndCityNumericFields':39*8,'total':values[city],'printedNameVariants':gaps,'otherOfficialTotals':otherTotals,'villages':units}
Path('verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:v if k not in ('printedNameVariants','villages') else len(v) for k,v in out.items()})
print('variants',gaps[:20])
