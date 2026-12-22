import csv,re,json,collections as C,unicodedata,hashlib
from pathlib import Path
rawroot=Path('..')
nums=lambda s:int(s.replace(',',''))
norm=lambda s:''.join(unicodedata.normalize('NFKC',s).split())
results={}
pages=Path('form3.txt').read_text().split('\f')
for office,ballot,orig in [('council','regional','直轄市區域議員'),('council','plains','直轄市平原議員'),('council','mountain','直轄市山原議員')]:
 data=json.load(open('../out-67000/'+office+'-'+ballot+'.json'));villages={(u['district'],u['townCode'],u['sourceVillage']):u for u in data['rows']}
 raw=C.defaultdict(dict);stats={}
 for r in csv.reader((rawroot/orig/'elctks.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['67','000'] and int(r[5]):raw[(r[2].zfill(2),r[5].zfill(4))][r[6]]=int(r[7])
 for r in csv.reader((rawroot/orig/'elprof.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['67','000'] and int(r[5]):stats[(r[2].zfill(2),r[5].zfill(4))]=(r[0]+r[1]+r[3].zfill(3),r[4].zfill(4),[int(r[j]) for j in (9,8,6,7)])
 districts={k[0] for k in raw};seen={};bad=[];diff=[];used=[]
 for page,p in enumerate(pages,1):
  h=' '.join(p.splitlines()[:5])
  if office=='council':
   if '縣表3-2' not in h:continue
   m=re.search(r'第\s*(\d+)\s*選舉區',h);assert m
   district=m[1].zfill(2)
   if district not in districts:continue
  elif '縣表3-3' in h:district='00'
  else:continue
  used.append(page)
  for li,line in enumerate(p.splitlines(),1):
   a=line.split();i=next((i for i,t in enumerate(a[:-1]) if t.endswith(('里','村')) and re.fullmatch(r'\d+',a[i+1])),None)
   if i is None:continue
   label=a[i];station=a[i+1].zfill(4);cells=a[i+2:]
   if not cells or not all(re.fullmatch(r'[\d,]+|[\d]*\.\d+',n) for n in cells):continue
   k=(district,station)
   if k not in raw:bad.append([page,li,k,label]);continue
   v=seen.setdefault(k,{'name':label,'votes':[],'stats':None,'pages':[]});assert v['name']==label,(k,v,label);v['pages'].append([page,li])
   if '.' in cells[-1]:
    A,B,Cc,D,E,F,G=map(nums,cells[-8:-1]);assert A+B==Cc and Cc+D==E and E+F==G,(k,cells)
    assert v['stats'] is None;v['stats']=[G,Cc,A,B];cells=cells[:-8]
   v['votes']+=list(map(nums,cells))
 agg={};blankSlots=[];glyphs=[]
 for k,v in seen.items():
  town,code,stat=stats[k];u=villages[k[0],town,code];r=raw[k];want=[r[n] for n in sorted(r,key=int)]
  
  expectedGlyphs={'0614':('⛂拔里','𦰡拔里'),'0615':('⛂拔里','𦰡拔里'),'0619':('\u202bﭖ\u202c南里','塭南里'),'0620':('\u202bﭖ\u202c南里','塭南里'),'0662':('公\u202bﭖ\u202c里','公塭里'),'1322':('石╖里','石𥕢里')}
  exactName=norm(v['name'])==norm(u['nameOfficial'])
  if not exactName and expectedGlyphs.get(k[1])==(v['name'],u['nameOfficial']):
   glyphs.append(dict(district=k[0],station=k[1],townCode=town,sourceVillage=code,printedText=v['name'],officialElectronicName=u['nameOfficial'],pages=v['pages']));exactName=True
  if not exactName or v['stats']!=stat or v['votes']!=want:diff.append([k,v,want,stat,u['nameOfficial']])
  if v['stats'] is not None:agg.setdefault(u['id'],[]).append(v['votes']+v['stats'])
 villageDiff=[]
 for u in data['rows']:
  got=[sum(q) for q in zip(*agg.get(u['id'],[]))];want=[u['votes'][n] for n in sorted(u['votes'],key=int)]+u['stats']
  if got!=want:villageDiff.append([u['id'],got,want])
 print(office,ballot,len(seen),len(raw),len(diff),diff[:2],len(villageDiff),villageDiff[:2],bad[:3],sorted(set(raw)-set(seen))[:5],flush=True)
 results[office+'-'+ballot]=dict(printedStations=len(seen),expectedStations=len(raw),missing=sorted(set(raw)-set(seen)),differences=diff,villageDifferences=villageDiff,unknownPrinted=bad,pages=used,blankCandidateNumberColumns=blankSlots,explicitSameStationGlyphVariants=glyphs,sha256=hashlib.sha256(Path('form3.pdf').read_bytes()).hexdigest())
Path('printed-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
