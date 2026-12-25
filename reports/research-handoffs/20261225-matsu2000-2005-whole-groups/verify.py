"""Reproduce the read-only source replay; the project tree and originals are not modified."""
import argparse,csv,io,json,hashlib,zipfile,urllib.request,concurrent.futures,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]; P=json.loads(Path(__file__).with_name('proof.json').read_bytes())
def retrieve(p):
 b=urllib.request.urlopen(urllib.request.Request(p['url'],headers={'User-Agent':'Mozilla/5.0'}),timeout=90).read()
 assert hashlib.sha256(b).hexdigest()==p['sha256'],p['url'];return b
def flat(b):return [r for v in json.loads(b).values()for r in v]
def key(r):return ':'.join(r[k]for k in ('prv_code','city_code','area_code','dept_code','li_code'))
def scope(r):return r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code']
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']; R=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
for case,pin in P['cases'].items():
 s=json.loads((ROOT/'assets/village-elections'/case/'09007.json').read_bytes())
 source=next(z for z in P['sourceChecks']if z['case']==case+'/09007')
 is2000=s['year']==2000
 ts=[p for p in P['precinctSources']if ('/P0/'in p['url'])==is2000]
 ms=[p for p in P['archivedCSVSourceChecks']if ('/2000%' in p['url'])==is2000]
 allsrc=source['sourceFiles']+ts+ms
 with concurrent.futures.ThreadPoolExecutor(max_workers=10)as e: data=dict(zip((p['url']for p in allsrc),e.map(retrieve,allsrc)))
 def rows(kind,grain):return flat(data[next(u for u in data if '/'+kind+'/'in u and '/'+grain+'/'in u)])
 def ticket(grain):return [r for r in rows('tickets',grain)if r.get('is_vice')!='Y']
 L,LP,DP,DT,CT,T,TP=ticket('L'),rows('profiles','L'),rows('profiles','D'),ticket('D'),ticket('C'),ticket('T'),rows('profiles','T')
 Csv=[list(csv.reader(io.StringIO(data[next(u for u in data if u.endswith('/'+n))].decode('utf-8-sig'))))for n in ('elbase.csv','elctks.csv','elprof.csv')];B,VT,PR=Csv
 num={c['id']:int(c['number'])for c in s['candidates']}; checks=0
 for i,u in enumerate(s['units']):
  a=pin['rows'][u['id']];assert u['nameOfficial']==a[2]and u['votes']==a[7]and [u['statistics'][f]for f in F]==a[8]
  original=u['originalReportingKey']; archive=u.get('archiveReportingKey',original).split(':')
  v=sorted((num[c],n)for c,n in u['votes']); stats=[u['statistics'][x]for x in F]
  t=[r for r in L if key(r)==original];lp=[r for r in LP if key(r)==original];assert len(lp)==1 and len(t)==len(v)
  assert all(r['area_name']==u['nameOfficial'] and scope(r)==u['townCode']for r in t+lp)
  assert sorted((r['cand_no'],r['ticket_num'])for r in t)==v and [lp[0][x]for x in R]==stats
  tv=[r for r in T if key(r)==original and r['tbox_no']==u['originalReportingCode']];tp=[r for r in TP if key(r)==original and r['tbox_no']==u['originalReportingCode']]
  assert sorted((r['cand_no'],r['ticket_num'])for r in tv)==v and len(tp)==1 and [tp[0][x]for x in R]==stats
  assert [r[5]for r in B if r[:5]==archive]==[u['nameOfficial']]
  for box in [0,int(archive[-1])]:
   assert sorted((int(r[6]),int(r[7]))for r in VT if r[:5]==archive and int(r[5])==box)==v
   z=[r for r in PR if r[:5]==archive and int(r[5])==box];assert len(z)==1 and [int(x)for x in z[0][6:10]]==[stats[2],stats[3],stats[1],stats[0]]
  assert sum(n for _,n in v)==stats[2] and stats[2]+stats[3]==stats[1]
  if is2000:assert [n for _,n in v]+[stats[2],stats[3],stats[1],stats[0]]==P['ceremony2000Paper']['rowsByStation'][i]
 for t in sorted({u['townCode']for u in s['units']}):
  us=[u for u in s['units']if u['townCode']==t]
  for n in num.values():
   assert [sum(v for u in us for c,v in u['votes']if num[c]==n)]==[r['ticket_num']for r in DT if scope(r)==t and r['cand_no']==n];checks+=1
  for x,y in zip(R,F):
   assert [sum(u['statistics'][y]for u in us)]==[r[x]for r in DP if scope(r)==t];checks+=1
 for n in num.values():
  assert [sum(v for u in s['units']for c,v in u['votes']if num[c]==n)]==[r['ticket_num']for r in CT if r['ris_prv_code']+r['ris_city_code']=='09007' and r['cand_no']==n];checks+=1
 if not is2000:
  for x,y in zip(R,F):
   assert [sum(u['statistics'][y]for u in s['units'])]==[r[x]for r in rows('profiles','C')if r['ris_prv_code']+r['ris_city_code']=='09007'];checks+=1
 assert checks==source['parentChecks']; print(case,'8 original scopes',source['voteCells'],'votes/32 statistics',checks,'parent checks; 3 original CSV and T/L/D/C controls')
reg=P['historicalRoster']['registry']
def roster(x):
 b=retrieve(x); z=zipfile.ZipFile(io.BytesIO(b)); t=z.read(z.namelist()[0]).decode('cp950','replace')
 d={}
 for line in t.splitlines():
  if not line.startswith('09007'):continue
  a=re.match(r'^(\d{11})(?:,\d{8},|,|\t)?(.+?)(?:,)?$',line);assert a,line;d[a[1]]=a[2].strip()
 assert set(d)==set(reg) and all(d[k]==v for k,v in reg.items()if k!='09007020005')
def changes(x):
 b=retrieve(x)
 for enc in ('utf-8-sig','cp950','utf-16-le','utf-16-be'):
  t=b.decode(enc,errors='ignore');assert '09007'not in t and '連江'not in t
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as e:
 list(e.map(roster,P['historicalRoster']['snapshots']))
 list(e.map(changes,P['historicalRoster']['downloadedChangeLists']))
paper=P['ceremony2000Paper']; retrieve(paper)
print('17 official complete RIS rosters/22 exact codes and 21 intact decoded names; 22 village change text documents; exact 2000 original paper fingerprint; no legal election-day geometry claim')
