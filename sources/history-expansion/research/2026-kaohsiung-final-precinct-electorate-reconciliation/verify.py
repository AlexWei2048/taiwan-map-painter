"""Reconcile the city's final public electorate counts to pinned contract data; no votes are transferred."""
from collections import defaultdict,Counter
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
from zipfile import ZipFile
import gzip,json,re,sys
import xml.etree.ElementTree as ET
src=Path(sys.argv[1] if len(sys.argv)>1 else 'ref')
src.mkdir(exist_ok=True)
refs=json.loads(Path('sources.json').read_text())
for f,s in refs.items():
 p=src/f
 if not p.exists():
  with urlopen(s['url'],timeout=60) as r:p.write_bytes(r.read())
 assert sha256(p.read_bytes()).hexdigest()==s['sha256'],f
ods=next(f for f in refs if f.endswith('.ods'))
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
tree=ET.fromstring(ZipFile(src/ods).read('content.xml'))
table,=[t for t in tree.iter(T+'table') if t.attrib[T+'name']=='高雄市']
def celltext(c):
 return ' '.join(''.join(p.itertext()) for p in c if p.tag.endswith('}p')).strip()
def columns(row):
 out=[]
 for c in row:
  out.extend([celltext(c)]*min(7,int(c.attrib.get(T+'number-columns-repeated',1))))
  if len(out)>=6:return out[:6]
 return out
ballots=['mayor','regional','plains','mountain']
rows={}
for i,r in enumerate(table.iter(T+'table-row'),1):
 col=columns(r)
 if i==4:assert col==['','','','區域','平原','山原']
 if len(col)<6 or not re.fullmatch(r'[0-9]{4}',col[1]):continue
 t,s=col[:2]
 assert s not in rows and len(t)>1
 values={}
 for b,c in zip(ballots,col[2:6]):
  assert re.fullmatch(r'(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)',c),(b,s,c)
  values[b]=int(c.replace(',',''))
 rows[s]=(i,t,values)
assert set(rows)=={f'{i:04}' for i in range(1,2090)}
official={}
for f in refs:
 if not f.endswith('.json.gz'):continue
 for r in json.load(gzip.open(src/f)):
  assert r['electionDate']=='2026-11-28' and r['countyCode']=='64000'
  b='mayor' if f=='mayor.json.gz' else r['electorate']
  k=b,r['station'];assert k not in official
  stats=r['statistics']
  assert stats['registered_voters']>=stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
  official[k]=r
assert set(official)=={(b,s) for b in ballots for s in rows}
count=Counter(); totals=Counter(); returnsTotals=Counter(); byTown=defaultdict(Counter)
different=[]; aliases=defaultdict(set); critical=[]
focus=set('0053 0060 0061 0263 0269 0613 0614 0618 0630 0638 0986 0992 1244 1270'.split())
for s,(i,t0,values) in rows.items():
 t='那瑪夏區' if t0=='那瑪夏' else t0
 for b,n in values.items():
  r=official[b,s]; t2=r['town'] if b=='mayor' else r['townOriginal']
  if t0!=t2 and t==t2:aliases[(t0,t)].add(s)
  x=r['statistics']['registered_voters']
  totals[b]+=n;returnsTotals[b]+=x
  byTown[t][b]+=n
  same=n==x and t==t2
  count[(b,'equal' if same else 'different')]+=1
  if not same or (s in focus and b in ('plains','mountain')):
   rec=dict(station=s,ballot=b,officialDistrictRaw=t0,returnsDistrictRaw=t2,odsRow=i,odsColumn={'mayor':'C','regional':'D','plains':'E','mountain':'F'}[b],announcedRegisteredVoters=n,returnsRegisteredVoters=x,returnsLocation=(r['statisticsPage']+':'+r['statisticsRow'] if b=='mayor' else dict(sheet=r['originalSheet'],rows=r['originalExcelRows'])),agreement=same)
   if not same:different.append(rec)
   if s in focus and b in ('plains','mountain'):critical.append(rec)
out=dict(mainEvidenceScope='same commission, separately published final electorate and official returns; not independent three-source verification',pollDate='2026-11-28',noticeDate='2026-11-27',odsSheet='高雄市',excludedSheets=['Sample','合併村里_Sample'],stations=len(rows),districts=len(byTown),ballotChecks={b:dict(agreement=count[b,'equal'],differences=count[b,'different'],announcedTotal=totals[b],returnsTotal=returnsTotals[b]) for b in ballots},districtTotals={k:dict(v) for k,v in sorted(byTown.items())},differences=different,aliases=[dict(officialRaw=a,normalized=b,stations=sorted(s)) for (a,b),s in aliases.items()],focusPriorPR862=critical,canResolveVillageSpecificRouting=False)
Path('reconciliation.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(out['ballotChecks'],ensure_ascii=False))
print('towns',out['districts'],'differences',different[:12], 'aliases',out['aliases'])
