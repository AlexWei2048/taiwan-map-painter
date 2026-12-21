from pathlib import Path
import hashlib,json,zipfile,io,csv,sys
from collections import defaultdict

if len(sys.argv)!=3: raise SystemExit('usage: replay_next_by_election_villages.py <checkout> <original evidence dir>')
root=Path(sys.argv[1]).resolve();p=Path(sys.argv[2]).resolve()
import os;os.chdir(p)
read=lambda f:json.loads(Path(f).read_text())
sha=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
Z=zipfile.ZipFile('cec-votedata.zip')
C={c['id']:c for c in read(root/'assets/history-by-elections.json')['contests']}
scope={'beidou':'中寮里 中寮里 中寮里 大道里 大道里 西德里 西德里 西德里 西德里 西安里 西安里 光復里 光復里 新政里 重慶里 五權里 七星里 七星里 居仁里 居仁里 東光里 東光里 文昌里 文昌里 文昌里 中和里 新生里 新生里 大新里 大新里'.split(),
       'fuli':'吳江村 東里村 萬寧村 新興村 竹田村 羅山村 石牌村 明里村 富里村 永豐村 豐南村 富南村 學田村'.split()}
scope['xinpi']='新埤村 新埤村 新埤村 建功村 建功村 打鐵村 南豐村 萬隆村 萬隆村 萬隆村 餉潭村 箕湖村 箕湖村'.split()
for e in ('beidou','fuli','xinpi'):assert len(scope[e])==(30 if e=='beidou' else 13)
A=[]
for k,contest,tc,gaz,result in [
 ('beidou','by:township:2023-08-05:彰化县:北斗鎮','10007190','d3c74a1a-cb49-47d1-b2d0-eb9c3b55d0fa','95c0c979-ee15-4954-9c0c-3caa5dfb9efb'),
 ('fuli','by:township:2023-06-18:花蓮县:富里鄉','10015100','62411c21-9553-457e-bc1f-29b3bb3ea8c8','0873c99f-7fc6-41cd-b330-1e774c993f4c'),
 ('xinpi','by:township:2025-01-11:屏东县:新埤鄉','10013150','33783b57-94a2-43ed-8990-d9a77cb3d600','2c85e2f9-78ec-4284-a1e5-07fe715658a0')]:
 c=C[contest];town=contest.split(':')[-1];N=len(c['candidates']);J=3+N;stat=['electorate','ballots','valid','invalid']
 prof=next(n for n in Z.namelist() if town in n and n.endswith('/prof.csv'));cand=prof.rsplit('/',1)[0]+'/cand.csv'
 def parse(n):
  for e in ('utf-8-sig','cp950','big5hkscs'):
   try:return list(csv.reader(io.StringIO(Z.read(n).decode(e))))
   except UnicodeDecodeError:pass
 order=[(int(r[0]),r[1]) for r in parse(cand)[1:]]
 assert [(i,'洪參民' if k=='beidou' and n=='洪参民' else n) for i,n in order]==[(r['number'],r['name']) for r in c['candidates']]
 by=defaultdict(list);seen=set()
 for r in parse(prof)[1:]:
  st=int(r[2]); assert r[0]==town and st not in seen and scope[k][st-1]==r[1];seen.add(st)
  x=[int(s.replace(',','')) for s in r[3:J]]
  a,b,u,v=[int(r[q].replace(',','')) for q in [J+6,J+2,J,J+1]]
  assert min(*x,a,b,u,v)>=0 and sum(x)==u and u+v==b<=a
  by[r[1]].append((st,x,[a,b,u,v]))
 assert seen==set(range(1,len(scope[k])+1))
 co=tc[:5];geo=f'assets/village-history/2022-11-18/{co}.json';fs=[i for i in read(root/geo) if i['townId']==tc]
 xref=read(root/f'assets/village-elections/2026-mayor-regional/{co}.json')['units'];out=[]
 for q,x in by.items():
  y,=[u for u in xref if u.get('townOfficial')==town and u.get('nameOfficial')==q and u.get('unitType')=='village']
  f,=[u for u in fs if u['name']==y['name']]
  out.append({'village':q,'referenceCode':f['id'],'stations':[r[0] for r in x],'candidateVotes':[sum(r[1][i] for r in x) for i in range(N)],'turnout':dict(zip(stat,[sum(r[2][i] for r in x) for i in range(4)]))})
 assert len({u['referenceCode'] for u in out})==len(fs)==len(by)
 assert [sum(u['candidateVotes'][i] for u in out) for i in range(N)]==[r['votes'] for r in c['candidates']]
 assert dict((j,sum(u['turnout'][j] for u in out)) for j in stat)==c['turnout']
 url=lambda u:f'https://web.cec.gov.tw/api/file/{u}.pdf'
 d={'contestId':contest,'townCode':tc,'officialCandidateLabels':[(x['number'],x['name']) for x in c['candidates']],'digitalCandidateLabels':order,'candidatesCSV':cand,'returnsCSV':prof,'gazette':{'url':url(gaz),'sha256':sha(k+'-gazette.pdf'),'scopeColumn':'所轄村里或鄰' if k=='beidou' else '所屬村里','scopeByStation':scope[k]},'officialResult':{'url':url(result),'sha256':sha(k+'-result.pdf'),'turnout':c['turnout'],'candidateTotals':[x['votes'] for x in c['candidates']]},'reference':{'path':geo,'notElectionDayLegalGeometry':True,'valid':len(out),'positiveAreaOverlaps':0},'villages':out,'remaining':('Signed setup/correction annex not located; April minutes and June official gazette/primary results corroborate, no superseding change found on official 112-year list.' if k=='fuli' else 'Preserve 洪參民 (signed results), retain 洪参民 (original export) in provenance. Election-day legal geometry not certified.')}
 if k=="xinpi":d["gazette"].update(article="https://web.cec.gov.tw/ptec/article/44195",signedNumber="屏選一字第11300015991號",pages=[1,2],scopeColumn="所屬村里");d["remaining"]="Legal geometry not certified; the sealed setup notice is visually verified against every original row."
 A.append(d);print(contest,len(out),len(out)*N,len(out)*4)
o={'schemaVersion':1,'status':'candidate-preflight-not-production','baseline':'036b6ea3b4dbe021fd21a8a1b1303c35f53771fc','officialZip':{'url':'https://data.cec.gov.tw/選舉資料庫/votedata.zip','sha256':sha('cec-votedata.zip')},'cases':A}
p.joinpath('next-bf.json').write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
