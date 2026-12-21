from pathlib import Path
from collections import Counter, defaultdict
import hashlib,json,csv,unicodedata
rd=lambda p:json.loads(Path(p).read_text())
urls=rd('party-tv/sources.json'); totals={}
for k,url in urls.items():
 p=Path(f'party-tv/{k}.csv');s=rd(f'party-stage/{k}.json'); names={v['id']:v['nameOfficial'] for v in s['candidates']}
 E={}
 for u in s['units']:
  for id,v in u['votes']:
   r=(u['countyOfficial'],u['townOfficial'],u['nameOfficial'],names[id])
   assert r not in E
   E[r]=v
 A={}
 for a in csv.DictReader(p.open(encoding='utf-8-sig')):
  assert a['選舉名稱']=='2020年不分區立委政黨票' and a['屆期']=='2020' and a['縣市']==s['units'][0]['countyOfficial']
  row=tuple(a[y] for y in ('縣市','鄉鎮市區','村里','政黨'))
  assert row not in A,row
  A[row]=int(a['得票數'].replace(',',''))
 both=set(E)&set(A); misses=set(E)-set(A);extra=set(A)-set(E);diff={z:(E[z],A[z]) for z in both if E[z]!=A[z]}
 print(k,len(E),len(A),len(both),len(misses),len(extra),len(diff))
 if misses:print('missing keys', sorted({x[:3] for x in misses})[:15],sorted({x[3] for x in misses})[:10])
 if extra:print('extra keys', sorted({x[:3] for x in extra})[:15],sorted({x[3] for x in extra})[:10])
 if diff:print('diff',list(diff.items())[:8])
 totals[k]=dict(url=url,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),official=len(E),derived=len(A),exact=len(both)-len(diff),mismatches=list(diff.items()),missing=list(sorted(misses)),extra=list(sorted(extra)))
Path('party-tv/crosscheck.json').write_text(json.dumps(totals,ensure_ascii=False,separators=(',',':'))+'\n')
