import csv,re,json,collections as C,unicodedata
from pathlib import Path
rawroot=Path('/tmp/isl1230/source')
nums=lambda s:int(s.replace(',',''))
norm=lambda s:''.join(unicodedata.normalize('NFKC',s).split())
results={}
for office,ballot,orig,files in [('council','regional','縣市區域議員',[(f'council-{i}.txt',str(i).zfill(2)) for i in range(1,7)]),('council','mountain','縣市山原議員',[('council-7.txt','07')]),('township','regional','縣市鄉鎮市長',[('township.txt','00')])]:
 data=json.load(open('out-10010/'+office+'-'+ballot+'.json'))
 villages={(u['district'],u['townCode'],u['sourceVillage']):u for u in data['rows']}
 raw=C.defaultdict(dict);stats={}
 for r in csv.reader((rawroot/orig/'elctks.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['10','010'] and int(r[5]):raw[(r[2].zfill(2),r[5].zfill(4))][r[6]]=int(r[7])
 for r in csv.reader((rawroot/orig/'elprof.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['10','010'] and int(r[5]):stats[(r[2].zfill(2),r[5].zfill(4))]=(r[0]+r[1]+r[3].zfill(3),r[4].zfill(4),[int(r[j]) for j in (9,8,6,7)])
 seen={};bad=[];diff=[]
 for f,district in files:
  for page,p in enumerate(Path(f).read_text().split('\f'),1):
   for li,line in enumerate(p.splitlines(),1):
    a=line.split();i=next((i for i,t in enumerate(a[:-1]) if t.endswith(('里','村')) and re.fullmatch(r'\d+',a[i+1])),None)
    if i is None:continue
    label=a[i];station=a[i+1].zfill(4);cells=a[i+2:]
    if not cells or not all(re.fullmatch(r'[\d,]+|[\d]*\.\d+',n) for n in cells):continue
    k=(district,station)
    if k not in raw:bad.append([f,page,li,k,label]);continue
    v=seen.setdefault(k,{'name':label,'votes':[],'stats':None,'pages':[]});assert v['name']==label,(k,v,label);v['pages'].append([f,page,li])
    if '.' in cells[-1]:
     A,B,Cc,D,E,F,G=map(nums,cells[-8:-1]);assert A+B==Cc and Cc+D==E and E+F==G,(k,cells)
     assert v['stats'] is None;v['stats']=[G,Cc,A,B];cells=cells[:-8]
    v['votes']+=list(map(nums,cells))
 agg={}
 for k,v in seen.items():
  town,code,stat=stats[k];u=villages[k[0],town,code];r=raw[k];want=[r[n] for n in sorted(r,key=int)]
  if norm(v['name'])!=norm(u['nameOfficial']) or v['stats']!=stat or v['votes']!=want:diff.append([k,v,want,stat,u['nameOfficial']])
  if v['stats'] is not None:agg.setdefault(u['id'],[]).append(v['votes']+v['stats'])
 villageDiff=[]
 for u in data['rows']:
  got=[sum(q) for q in zip(*agg.get(u['id'],[]))];want=[u['votes'][n] for n in sorted(u['votes'],key=int)]+u['stats']
  if got!=want:villageDiff.append([u['id'],got,want])
 print(office,ballot,len(seen),len(raw),len(diff),diff[:2],len(villageDiff),villageDiff[:2],bad[:3],sorted(set(raw)-set(seen))[:5])
 results[office+'-'+ballot]=dict(printedStations=len(seen),expectedStations=len(raw),missing=sorted(set(raw)-set(seen)),differences=diff,villageDifferences=villageDiff,unknownPrinted=bad)
Path('chiayi-county-printed-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
