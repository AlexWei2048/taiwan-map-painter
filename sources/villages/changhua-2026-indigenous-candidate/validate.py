import os,json,re,zipfile,xml.etree.ElementTree as E,subprocess,unicodedata as U
from pathlib import Path
from collections import defaultdict,Counter
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
p=E.fromstring(zipfile.ZipFile('notice.ods').read('content.xml'))
q=defaultdict(set)
def split(v):return {U.normalize('NFC',s.strip()) for s in re.split('[、，,\n]+',v) if s.strip()}
stations=set()
for sheet in p.iter(T+'table'):
 s=None
 for j,r in enumerate(sheet.iter(T+'table-row'),1):
  a=[]
  for c in r:
   a.extend([''.join(c.itertext()).strip()]*min(7,int(c.get(T+'number-columns-repeated','1'))))
   if len(a)>=7:break
  a=(a+['']*7)[:7]
  t=re.fullmatch(r'彰化縣(.+?)第(\d{4})投開票所',a[0])
  if t:s=(t[1],t[2]);stations.add(s)
  if s and j>=3:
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
Path('receipt-candidate.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
