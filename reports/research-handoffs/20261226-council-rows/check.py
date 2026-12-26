from pathlib import Path
import json,sys,zipfile,xlrd,hashlib,collections,re
if not __debug__:raise RuntimeError('Run without -O')
archive=Path(sys.argv[1])
sha=lambda data:hashlib.sha256(data).hexdigest()
assert sha(archive.read_bytes())=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
z=zipfile.ZipFile(archive)
def num(x):
 t=str(x).strip().replace(',','')
 assert re.fullmatch('[0-9]+',t),t
 return int(t)
files=json.load(open(sys.argv[2]))
tot=collections.Counter()
changes={}
for file,ids in files.items():
 s=json.load(open(file));code=s['countyCode'];ballot=s['ballot']
 assert s['year']==2026 and s['electionDate']=='2026-11-28' and s['office']=='council' and ballot in ('mountain','plains')
 [member]=[n for n in z.namelist() if '/縣表3-2-'+code+'(' in n and n.endswith('.xls')]
 raw=z.read(member);book=xlrd.open_workbook(file_contents=raw,on_demand=True)
 targets={u['id']:u for u in s['units'] if u['id'] in ids}
 assert len(targets)==len(ids)
 district={};counts=collections.Counter();out={}
 for dc in sorted(set(u['districtCode']for u in targets.values())):
  sheet='第'+str(int(dc))+'選舉區'
  tab=book.sheet_by_name(sheet)
  n=next(i for i,x in enumerate(tab.row_values(1))if '有效票數' in x)-3
  assert all(num(x.split('\n')[0])==i for i,x in enumerate(tab.row_values(2)[3:3+n],1))
  byname=collections.defaultdict(list);town=''
  for row in range(5,tab.nrows):
   a=tab.row_values(row)
   if a[0]:town=str(a[0]).strip()
   if not str(a[2]).strip().isdigit():continue
   label=str(a[1]).strip();nextrow=row+1
   while label.endswith('、'):
    continuation=tab.row_values(nextrow)
    assert continuation[1] and not continuation[0] and not any(continuation[2:])
    label+=continuation[1].strip();nextrow+=1
   # Raw private-use glyphs only at these exact county, district, town and station keys.
   aliases={
    ('10013','12','新園鄉',552,'瓦\ue008村'):'瓦磘村',
    ('10013','13','東港鎮',233,'下\ue02d里'):'下廍里',
    ('10013','08','里港鄉',383,'三\ue02d村、中和村'):'三廍村、中和村',
    ('64000','12','左營區',635,'\ue02d後里'):'廍後里',
    ('67000','12','安南區',748,'公\ue006里'):'公塭里',
    ('67000','12','安南區',676,'\ue006南里'):'塭南里',
    ('67000','12','新化區',667,'\ue000拔里'):'𦰡拔里',
    ('67000','12','西港區',359,'\ue012林里'):'檨林里',
    ('67000','12','麻豆區',439,'寮\ue02d里'):'寮廍里',
    **{('63000',d,'萬華區',1331,'糖\ue02d里'):'糖廍里' for d in ('07','08')},
    **{('67000',d,'官田區',469,'南\ue02d里'):'南廍里' for d in ('12','13')}}
   label=aliases.get((code,dc,town,num(a[2]),label),label)
   byname[town,tuple(sorted(label.split('、')))].append((row+1,num(a[2]),[num(a[i]) for i in [*range(3,n+3),n+3,n+4,n+5,n+9]]))
  for uid,u in targets.items():
   if u['districtCode']!=dc:continue
   rows=byname[u['townOfficial'],tuple(sorted(u['nameOfficial'].split('、')))]
   if not rows:counts['label']+=1;continue
   if u.get('stationIds'):rows=[r for r in rows if str(r[1]).zfill(4) in u['stationIds']]
   if u.get('stationIds') and sorted(int(x)for x in u['stationIds'])!=sorted(x[1]for x in rows):counts['station']+=1;continue
   vals=[sum(x) for x in zip(*(x[2] for x in rows))]
   expected={cid:v for cid,v in u['votes']}
   cand=[x['id']for x in sorted([x for x in s['candidates'] if x['id'] in expected],key=lambda x:int(x['number']))]
   assert sorted(int(x['number']) for x in s['candidates'] if x['id'] in expected)==list(range(1,n+1))
   if set(expected)!=set(cand):counts['candidate']+=1;continue
   if vals!=[expected[x]for x in cand]+[u['statistics'][k] for k in ('valid_votes','invalid_votes','ballots_cast','registered_voters')]:counts['votes']+=1;continue
   assert sum(vals[:n])==vals[n] and vals[n]+vals[n+1]==vals[n+2]<=vals[n+3]
   counts['matched']+=1;counts['cells']+=n
   out[uid]=[row[0] for row in rows]
 print(code,ballot,len(ids),dict(counts))
 tot.update(counts)
 if out:
  proof=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',file=member,sha256=sha(raw),rows=out)
  assert 'councilWorkbook2026' not in s or s['councilWorkbook2026']==proof
  s['councilWorkbook2026']=proof
  changes[file]=s
print(tot)
assert tot['matched']==sum(map(len,files.values()))==6316
if '--apply' in sys.argv:
 for p,s in changes.items():Path(p).write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
