"""python verify.py path/to/main/assets/history-2026.json [--write]"""
from pathlib import Path
import collections as C, hashlib, gzip, html, io, json, re, sys, tarfile, zipfile,xml.etree.ElementTree as E
D=Path(__file__).resolve().parent
main=json.loads(Path(sys.argv[1]).read_bytes())
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
ROOT='https://vote.cec.gov.tw/2026-local/zh-TW/'
raw={}
for f in sorted(D.glob('source-*.tar.gz')):
 with tarfile.open(f) as tg:
  for m in tg.getmembers():
   assert m.isfile() and m.name not in raw
   raw[m.name]=tg.extractfile(m).read()
seen=set()
def table(p,expected,title):
 seen.add(p); s=raw[p].decode()
 def tags(tag,h):
  return [' '.join(html.unescape(re.sub('<[^>]+>','',x)).split()) for x in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',h,re.S)]
 assert tags('b',s)[0]==title,(p,tags('b',s)[0])
 assert tags('th',s)==expected,(p,tags('th',s))
 return [tags('td',x) for x in re.findall(r'<tr\b[^>]*>(.*?)</tr>',re.search(r'<tbody>(.*?)</tbody>',s,re.S)[1],re.S)]
def n(s):
 assert re.fullmatch(r'\d+(?:,\d{3})*',s)
 return int(s.replace(',',''))
CAND=['註記','號次','姓名','性別','得票數','得票率%','推薦之政黨']
STAT=['投票所','選舉人數','投票數','有效票數','無效票數','投票率%']
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}';P='{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
a=E.fromstring(zipfile.ZipFile(D/'scope.ods').read('content.xml'))
roster={}
for rr in a.iter(T+'table-row'):
 v=[''.join(''.join(x.itertext()) for x in c.iter(P+'p')).strip() for c in rr]
 m=re.fullmatch(r'基隆市(.+)第(\d{4})投開票所',v[0])
 if m:
  t,s=m.groups(); assert s not in roster
  roster[s]=(t,v[1])
assert set(roster)=={f'{i:04}' for i in range(1,289)}
names={'童子瑋':'童子玮','魏造文':'魏造文','謝國樑':'谢国梁'}
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍'}
refs=[x for x in main['rows'] if (x['type'],x['county'])==('mayor','基隆市')]
city={r['number']:r for r in refs if r['level']=='county'}
source=table('TC/10017000000000000.html',CAND,'基隆市 市長選舉 候選人得票數')
meta={}
for mark,b,name,sex,v,_,party in source:
 r=city[b]; assert (names[name],sex,parties[party],n(v),mark in ('◎','●'))==(r['name'],r['gender'],r['party'],r['votes'],r['elected'])
 meta[b]=(name,sex,party,r['candidateId'])
assert len(meta)==len(city)==3
towns='中正區 七堵區 暖暖區 仁愛區 中山區 安樂區 信義區'.split()
station=[]; town_proof={}; county=C.Counter()
for i,town in enumerate(towns,1):
 code=f'{i:02}0'; path=f'SC/1001700{code}0000000.html'
 upper,*rr=table(path,STAT,f'基隆市 市長選舉 {town} 選舉概況'); assert upper[0]=='總計'
 namesimp=town.translate(str.maketrans('區愛樂義','区爱乐义'))
 stat_main=next(r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='基隆市' and r['town']==namesimp)
 tc={r['number']:r['votes'] for r in refs if r['level']=='town' and r['town']==namesimp}
 stats=C.Counter(); votes=C.Counter(); used=set()
 for s,el,cast,val,invalid,pct in rr:
  assert s not in used and roster[s][0]==town;used.add(s)
  el,cast,val,invalid=map(n,(el,cast,val,invalid));assert el>=cast==val+invalid
  assert abs(float(pct)-(100*cast/el if el else 0))<0.006
  stats.update(dict(zip(fields,(el,cast,val,invalid))))
  cp=f'TC/1001700{code}000{s}.html'
  source_rows=table(cp,CAND,f'基隆市 市長選舉 {town} 候選人得票數'); cv={}
  for mark,b,cn,sex,v,rate,pty in source_rows:
   assert b not in cv and (cn,sex,pty)==meta[b][:3]
   v=n(v); assert abs(float(rate)-(100*v/val if val else 0))<0.006; cv[b]=v
  assert set(cv)==set(meta) and sum(cv.values())==val
  votes.update(cv)
  station.append(dict(election_date='2026-11-28',office='mayor',county_code='10017',district_id='mayor:10017',town_code='10017'+code,town_raw=town,station=s,station_name_raw=roster[s][1],statistics=dict(zip(fields,(el,cast,val,invalid))),candidate_votes={meta[b][3]:v for b,v in cv.items()},stats_source=ROOT+path,votes_source=ROOT+cp))
 assert used=={s for s,r in roster.items() if r[0]==town}
 assert [stats[f] for f in fields]==list(map(n,upper[1:5]))==[stat_main[f] for f in fields]
 assert votes==tc,(town,votes,tc)
 county.update(stats);county.update(votes)
 town_proof[town]=len(used)
contest=next(x for x in main['contests'] if x['contest_id']=='mayor:10017')
assert [county[f] for f in fields]==[contest[f] for f in fields]
assert all(county[b]==r['votes'] for b,r in city.items())
assert len(station)==288 and len(seen)==296 and seen==set(raw)
def js(x):return (json.dumps(x,ensure_ascii=False,indent=2)+'\n').encode()
proof=dict(stations=288,towns=town_proof,vote_cells=864,stats_values=1152,county_totals=dict(county),source_files=len(raw),roster_sha256=hashlib.sha256((D/'scope.ods').read_bytes()).hexdigest())
for file,b in [('station-returns.json.gz',gzip.compress(js(station),mtime=0)),('crosscheck.json',js(proof)),('source-manifest.json',js({p:{'url':ROOT+p,'sha256':hashlib.sha256(b).hexdigest()} for p,b in sorted(raw.items())}))]:
 if '--write' in sys.argv:(D/file).write_bytes(b)
 else: assert (gzip.decompress((D/file).read_bytes())==gzip.decompress(b) if file.endswith('.gz') else (D/file).read_bytes()==b)
print('PASS',proof)
