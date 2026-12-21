import os,json,re,zipfile,xml.etree.ElementTree as E,subprocess,unicodedata as U
from pathlib import Path
from collections import defaultdict,Counter
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
p=E.fromstring(zipfile.ZipFile('notice.ods').read('content.xml'))
q=defaultdict(set)
def split(v):return {U.normalize('NFC',s.strip()) for s in re.split('[、，,\n]+',v) if s.strip()}
stations=set(); coveredWitness=[]
for sheet in p.iter(T+'table'):
 s=None; carried=None
 for j,r in enumerate(sheet.iter(T+'table-row'),1):
  a=[]; cells=[]
  for c in r:
   repeats=min(7,int(c.get(T+'number-columns-repeated','1')))
   cells.extend([c]*repeats);a.extend([''.join(c.itertext()).strip()]*repeats)
   if len(a)>=7:break
  a=(a+['']*7)[:7]
  t=re.fullmatch(r'彰化縣(.+?)第(\d{4})投開票所',a[0])
  if t:s=(t[1],t[2]);stations.add(s)
  if s and j>=3 and len(cells)>=7:
   v=cells[5]
   if v.tag==T+'covered-table-cell' and carried and carried[0]==s and carried[1]<j<=carried[2]:
    a[5]=carried[3]
    coveredWitness.append({'station':s[1],'town':s[0],'sheet':sheet.get(T+'name'),'anchorRow':carried[1],'coveredRow':j,'village':a[5],'ballotText':a[6]})
   else:
    span=int(v.get(T+'number-rows-spanned','1'))
    carried=(s,j,j+span-1,a[5]) if (v.tag==T+'table-cell' and span>1 and int(v.get(T+'number-columns-spanned','1'))==1 and a[5]) else None
   for b,tag in [('plains','平地原住民'),('mountain','山地原住民')]:
    if tag in a[6]:q[(*s,b)].update(split(a[5]))
assert len(stations)==1087,len(stations)
G=json.load(open('changhua.geojson'))['features']
off={v['properties']['VILLCODE']:v['properties'] for v in G}
root=Path(os.environ['ISLAND_REPO']).resolve()
D=root/'assets/map-villages-current-3.json'
pub={v['id']:v for v in json.loads(D.read_text()) if v['id'].startswith('10007')}
names=list({x for o in off.values() for x in [o['TOWNNAME'],o['VILLNAME']] if x})
vals=subprocess.run(['node','-e',"const f=require(process.argv[1]).Converter({from:'t',to:'cn'});process.stdout.write(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(s=>f(s))))",str(root/'assets/opencc.js')],input=json.dumps(names),text=True,capture_output=True,check=True).stdout
sim=dict(zip(names,json.loads(vals))).__getitem__
p=json.load(open('screen.json'));out={}
for b,x in p.items():
 c=Counter(); selected=[]
 for u in x['validatedCandidateRows']:
  v=u['memberVillages'][0];t=u['town'];ids=u.get('referenceMapIds') or []
  if any(q[(t,s,b)]!={v} for s in u["mappedStationNumbers"]):c["noticeDiff"]+=1;print("NOTICE DIFF",b,t,v,u["mappedStationNumbers"]);continue
  c['directNoticeMatch']+=1
  if len(ids)!=1 or ids[0] not in off or ids[0] not in pub:c['noReferenceId']+=1;continue
  I=ids[0];o=off[I];w=pub[I]
  if o['TOWNNAME']!=t or o['VILLNAME']!=v or w['townId']!=o['TOWNCODE'] or not w['d'] or w['town'] not in [t,sim(t)] or w['name'] not in [v,sim(v)]:
   c['referenceDifference']+=1;print('DIFF',t,v,I,o['VILLNAME'],w['town'],w['name']);continue
  c['exactReferenceCodeName']+=1
  selected.append({'town':t,'village':v,'code':I,'stations':u['mappedStationNumbers'],'workbookRows':u['workbookRows'],'votes':u['candidateVotes'],'statistics':u['fullyMappedStatistics']})
 assert len(selected)==len({z['code'] for z in selected})
 out[b]={'counts':dict(c),'candidateVoteCells':sum(len(z['votes']) for z in selected),'fourStatisticFields':4*len(selected),'validVotes':sum(z['statistics']['valid_votes'] for z in selected),'rows':selected}
 print(b,c,{k:v for k,v in out[b].items() if k not in ('counts','rows')})
expected={'plains':{('二林鎮','華崙里'),('伸港鄉','溪底村'),('鹿港鎮','東崎里')},'mountain':{('彰化市','福山里')}}
out2={}
for b,t in expected.items():
 rows=[r for r in out[b]['rows'] if (r['town'],r['village']) in t];assert len(rows)==len(t)
 for z in rows:
  z['coveredCells']=[w for w in coveredWitness if w['town']==z['town'] and w['station'] in z['stations'] and w['village']==z['village'] and ('平地原住民' if b=='plains' else '山地原住民') in w['ballotText']]
  assert len(z['coveredCells'])==1
  assert '0247' not in z['stations']
 out2[b]=rows
Path('covered-addenda.json').write_text(json.dumps(out2,ensure_ascii=False,indent=2)+'\n')
Path('full-covered-replay.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
