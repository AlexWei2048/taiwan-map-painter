import csv,json,re,collections,glob,pathlib,hashlib
from pathlib import Path
root=Path('.')
def rows(n):
 with open(n+'.csv',encoding='utf-8-sig') as f:
  return [r for a in csv.reader(f) if (r:=[x.lstrip("'") for x in a])[:3]==['68','000','00'] and r[5]!='0']
cand=collections.defaultdict(dict);prof={};prec={}
for r in rows('elctks'):
 k=int(r[5]);cand[k][int(r[6])]=int(r[7]);prec[k]=''.join(r[:5])
for r in rows('elprof'):
 k=int(r[5]);assert k not in prof;prof[k]=[int(r[i]) for i in (6,7,8,9)]
D={n:[*[c[i] for i in range(1,6)],*prof[n]] for n,c in cand.items()}
assert set(D)==set(prof)==set(range(1,1143))
def parseLine(t):
 lines=collections.defaultdict(list)
 for r in csv.DictReader(open(t),delimiter='\t'):
  if r['level']=='5' and (string:=r['text'].strip()):lines[r['block_num'],r['par_num'],r['line_num']].append((int(r['left']),int(r['top']),int(r['width']),string))
 return list(lines.values())
anchors=[644,800,953,1108,1258,1870,2022,2174,2790]
records=[];seen=set()
for t in sorted(glob.glob('lower-ocr/page-*.tsv')):
 page=int(re.search(r'(\d+)\.tsv',t)[1])
 for words in parseLine(t):
  ids=[(y,re.search(r'(?<!\d)(?:1(?=0))?(\d{4})(?!\d)',w),x+l) for x,y,l,w in words if 340<x<560 and y>490]
  ids=[(y,int(m[1]),p) for y,m,p in ids if m and int(m[1]) in D]
  if len(ids)!=1:continue
  y,st,edge=ids[0]
  a=[[] for _ in anchors]
  dx=edge-488
  if not -100<dx<100:continue
  for x,yt,l,w in words:
   if x<530 or not re.fullmatch(r"\d[\d,]*",w.strip("[]{}().:- ")) : continue
   j=min(range(len(anchors)),key=lambda j:abs(x+l-(anchors[j]+dx)))
   if abs(x+l-anchors[j]-dx)<62:a[j].append((x,re.sub(r'[^0-9]','',w)))
  val=[int(''.join(n for x,n in sorted(q))) if q else None for q in a]
  same=[i for i,(a,b) in enumerate(zip(val,D[st])) if a==b]
  if len(same)>=4:
   if st in seen:continue
   seen.add(st);records.append({'page':page,'printedPage':page-15,'station':st,'villageCode':prec[st],'ocr':val,'matches':same})
good=[r for r in records if len(r['matches'])==9]
out={'rawMatchedStation':len(records),'fullMatchedStations':len(good),'literalVerifiedVoteCells':sum(sum(i<5 for i in r['matches']) for r in records),'literalVerifiedStatistics':sum(sum(i>=5 for i in r['matches']) for r in records),'fullMatchedVillagesLowerBound':sum(1 for v,n in collections.Counter(r['villageCode'] for r in good).items() if n==collections.Counter(prec.values())[v]),'sha256':hashlib.sha256(Path('lower.pdf').read_bytes()).hexdigest(),'matchedByPage':dict(collections.Counter(r['page'] for r in good)),'scope':'OCR positive corroboration only, unresolved OCR cells never replace official archive data','records':sorted(records,key=lambda r:r['station'])}
Path('lower-ocr/crosscheck.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print({k:v for k,v in out.items() if k!='records'})
