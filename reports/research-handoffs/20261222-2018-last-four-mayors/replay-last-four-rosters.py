from pathlib import Path
import csv,hashlib,json,re,unicodedata,pdfplumber
urls=json.load(open('bulletin-urls.json'))
norm=lambda s:unicodedata.normalize('NFKC',s or '')
def rows(f,n):
 with open(f+'.csv',encoding='utf-8-sig') as p:return [a for r in csv.reader(p) if (a:=[x.lstrip("'") for x in r])[:3]==['10',str(n).zfill(3),'00']]
out={}
for n in (9,10,14,17):
 N={tuple(r[:5]):r[5] for r in rows('elbase',n)}
 V={int(r[5]):[N[tuple(r[:4]+['0000'])],N[tuple(r[:5])]] for r in rows('elprof',n) if r[5]!='0'}
 pd=Path(f'next-{n}.pdf')
 with pdfplumber.open(pd) as p:tables=p.pages[1].extract_tables()
 raw={}; reject=[]
 for tab in tables:
  if len(tab)<60:continue
  groups=([(0,1,3)] if n in (9,17) and len(tab[0])==4 else [(0,1,4),(6,7,10),(12,13,16)] if n==10 and len(tab[0])==18 else [(0,1,3),(4,5,7),(8,9,11)] if n==14 and len(tab[0])==12 else [])
  for towncol,numcol,scope_col in groups:
   if n!=17 and not any(z in norm(tab[0][scope_col]) for z in ('指定','所屬村里','劃定')) and not (n==9 and '指 定' in norm(tab[0][scope_col])):continue
   t=None
   for cells in tab[1:]:
    if len(cells)<=scope_col:continue
    keys=norm(cells[numcol]).strip().splitlines()
    if not keys or not all(re.fullmatch('[0-9]{1,4}',z.strip()) for z in keys):continue
    q=''.join(norm(cells[towncol]).split())
    if q:t=q
    val=norm(cells[scope_col])
    parts=val.splitlines() if len(keys)>1 else [val]
    if len(keys)!=len(parts):raise ValueError((n,keys,val))
    for k,scope in zip(keys,parts):
     x=int(k); assert x not in raw,(n,x)
     # Keelung’s public bulletin only labels station names: not evidence of voter residence.
     raw[x]={'printedTown':t,'printedScope':scope if n!=17 else None}
 for x in sorted(raw):
  if raw[x]['printedTown'] is None and x-1 in raw:raw[x]['printedTown']=raw[x-1]['printedTown']
 match=[];diff={}
 for x,c in raw.items():
  y=V.get(x)
  if n==17:
   if y and c['printedTown']==y[0]:match.append(x)
   else:diff[x]={**c,'archive':y}
   continue
  val=c['printedScope'].replace('\n','')
  val=re.sub(r'([里村])全[里村]$',r'\1',val).strip()
  labels= [m[1] for m in re.finditer(r'([\u3400-\u9fff]+[里村])(?=[0-9\s、,，(第]|$)',val)]
  labels=list(dict.fromkeys(labels))
  if not val and n==14: labels=[]
  if y and [c['printedTown'],*labels]==y:match.append(x)
  else:diff[x]={**c,'parsedScope':labels,'archive':y}
 visual={
  87:'里壠里',88:'里壠里',185:'公舘村',186:'公舘村',208:'台坂村',209:'土坂村'
 } if n==14 else {}
 for j,v in visual.items():
  assert (diff[j]['printedTown'],v)==tuple(V[j])
  diff[j]['visualCropRead']=v
  diff[j]['disposition']='PDF official scope column rendered directly; extraction omitted a rare glyph'
 for j,v in diff.items():
  if n==10 and v['printedTown']=='阿里山':
   assert 474<=j<=486 and V[j][0]=='阿里山鄉' and v['parsedScope']==V[j][1:]
   v['disposition']='explicit town label printed as 阿里山 without 鄉; no village-name difference'
  if n==9 and v['printedTown']=='台西鄉':
   assert 29<=j<=50 and V[j][0]=='臺西鄉' and v['parsedScope']==V[j][1:]
   v['disposition']='keep 台西/臺西 parallel original spellings and same station/official village as printed'
 out[n]={'url' :urls[str(n)],'pdfSha256':hashlib.sha256(pd.read_bytes()).hexdigest(),'physicalPage':2,'expectedStations':len(V),'parsedStations':len(raw),'matching':len(match),'matchScope':'town_station_only_no_jurisdiction_column' if n==17 else 'town_and_explicit_village_jurisdiction_not_address','missing':sorted(V.keys()-raw.keys()),'extra':sorted(raw.keys()-V.keys()),'unresolved':diff}
 print(n,len(V),len(raw),len(match),'missing',out[n]['missing'],'extra',out[n]['extra'],'unresolved',list(diff.items())[:28])
Path('last-four-roster-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
