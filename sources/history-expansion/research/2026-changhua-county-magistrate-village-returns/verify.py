"""Rebuild Changhua 2026 county-magistrate precinct and village evidence.
Usage after extracting all raw archives: python verify.py history-2026.json map-villages-current-3.json
Requires pdftotext (Poppler).
"""
from lxml import html,etree
from pathlib import Path
from collections import defaultdict,Counter
from hashlib import sha256
from zipfile import ZipFile
import csv,json,gzip,sys,re,subprocess

root=Path('raw')
base='https://vote.cec.gov.tw/2026-local/zh-TW/'
keys=('registered_voters','ballots_cast','valid_votes','invalid_votes')
co='10007'
def read(p): return json.loads(Path(p).read_bytes())
external=read('external-sources.json')
def check_hash(path,expected):assert sha256(Path(path).read_bytes()).hexdigest()==expected,path
for path,ref in external['downloadForReplay'].items():check_hash(path,ref['sha256'])
check_hash(sys.argv[1],external['parentInputs']['history-2026.json']['sha256'])
check_hash(sys.argv[2],external['parentInputs']['map-villages-current-3.json']['sha256'])
def num(x): return int(x.replace(',',''))
def sumdict(ds):
 a=Counter()
 for d in ds:a.update(d)
 return dict(a)
def valid(s,v):
 a,b,e,i=(s[k] for k in keys)
 assert 0<=e<=b<=a and i>=0 and b==e+i and sum(v.values())==e and min(v.values())>=0,(s,v)
def dump(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def pack(p,d):Path(p).write_bytes(gzip.compress(json.dumps(d,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
sources={}
def provenance(path,url,table):
 sources[str(path)]={'url':url,'table':table,'sha256':sha256(path.read_bytes()).hexdigest()}
def table(kind,t='000',sn='0000'):
 url=f'{kind}/{co}00{t}000{sn}.html'
 path=root/url.replace('/','_')
 h=html.fromstring(path.read_text(encoding='utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '彰化縣' in title and '縣長選舉' in title and ('候選人得票數' if kind=='TC' else '選舉概況') in title and (t=='000' or towns[t] in title),(path,title)
 provenance(path,base+url,title)
 return str(path),[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
def votes(rows):
 d={r[1]:num(r[4]) for r in rows if len(r)==7}
 assert len(rows)==len(d)>0
 return d
def stats(row):
 assert len(row)==6
 return dict(zip(keys,map(num,row[1:5])))

directory=root/'scope/10007_deptLi.json'
provenance(directory,'https://info.cec.gov.tw/vote2026/static/json/dist/10007_deptLi.json','中選會彰化縣鄉鎮市村里查詢名錄')
dep=read(directory)['depts']
towns={x['deptCode']:x['deptName'] for x in dep}
villids={(x['deptName'],v['liName']):v['liCode'] for x in dep for v in x['lis']}
assert len(towns)==26 and len(villids)==591
notice=root/'notice.ods'
provenance(notice,'https://web.cec.gov.tw/api/file/91dd5ae1-e7c1-4d12-9745-8e8682b110fe.ods','彰化縣各鄉鎮市投開票所設置地點一覽表；一般選舉人所屬村里、鄰別')
z=etree.fromstring(ZipFile(notice).read('content.xml')); ns={'t':z.nsmap['table'],'p':z.nsmap['text']}
station_scope={}; blank=[]
for sheet in z.xpath('//t:table',namespaces=ns):
 name=sheet.get('{'+ns['t']+'}name')
 for lineno,row in enumerate(sheet.xpath('./t:table-row',namespaces=ns),1):
  a=['|'.join(c.xpath('.//p:p//text()',namespaces=ns)).strip() for c in row]
  m=re.fullmatch(r'彰化縣(.+)第([0-9]{4})投開票所',a[0] if a else '')
  if not m:continue
  town,sn=m.groups()
  assert town in towns.values() and sn not in station_scope
  station_scope[sn]={'town':town,'rawVillage':a[3],'rawNeighbors':a[4],'sheet':name,'row':lineno}
assert len(station_scope)==1087,len(station_scope)

noticepdf=root/'notice.pdf'
provenance(noticepdf,'https://web.cec.gov.tw/api/file/bf50f838-0df6-4915-917f-6745458e9fcb.pdf','95頁投開票所設置地點一覽表')
pages={}
for page,ptext in enumerate(subprocess.check_output(['pdftotext','-layout',str(noticepdf),'-'],text=True).split('\f'),1):
 for station in re.findall(r'\b([0-9]{4})投開票所',ptext):
  assert station not in pages
  pages[station]=page
assert set(pages)==set(station_scope) and max(pages.values())==95
mapfile=Path(sys.argv[2])
maprows={x['id']:x for x in read(mapfile) if x['county']=='彰化县'}
code_to_name={co+dept['deptCode']+v['liCode']:(dept['deptName'],v['liName']) for dept in dep for v in dept['lis']}
assert set(maprows)==set(code_to_name) and len(maprows)==591
assert all(x['townId']==k[:8] and isinstance(x['d'],str) and x['d'].startswith('M') for k,x in maprows.items())
reference=[{'id':k,'officialTown':t,'officialVillage':v,'referenceTown':maprows[k]['town'],'referenceVillage':maprows[k]['name']} for k,(t,v) in sorted(code_to_name.items())]
winner=root/'winner.pdf'
provenance(winner,'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf','正式當選人名單，PDF第2頁')
winnerpage=subprocess.check_output(['pdftotext','-f','2','-l','2','-layout',str(winner),'-'],text=True)
winners=re.findall(r'^彰化縣\s+(\S+)\s+[^\n]+?([\d,]+)\s*$',winnerpage,re.M)
assert winners==[('陳素月','300,929')],winners

tvfile=root/'tv.csv'
provenance(tvfile,'https://taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E9%95%B7_2026_%E5%BD%B0%E5%8C%96%E7%B8%A3.csv?v=20261204022701','2026年縣市長選舉 彰化縣村里候選人票（同源交叉對帳）')
tv={}
tv_identity={}
for r in csv.DictReader(tvfile.open(encoding='utf-8-sig')):
 assert (r['選舉名稱'],r['屆期'],r['縣市'],r['選區'])==('2026年縣市長選舉','2026','彰化縣','彰化縣')
 k=(r['鄉鎮市區'],r['村里'],r['號次'])
 assert k not in tv
 tv[k]=num(r['得票數'])
 a=(r['候選人'],r['政黨'])
 assert tv_identity.setdefault(r['號次'],a)==a
assert {(a,b) for a,b,_ in tv}==set(villids)
main=read(sys.argv[1]); P=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='彰化县']
cp={str(r['number']):r for r in P if r['level']=='county'}
cf,cr=table('TC'); cv=votes(cr)
sf,sr=table('SC'); assert sr[0][0]=='總計' and len(sr)==27
county_stats=stats(sr[0]); per_town={r[0]:stats(r) for r in sr[1:]}
cc=next(r for r in main['contests'] if r['contest_id']=='mayor:10007')
assert {k:cc[k] for k in keys}==county_stats==sumdict(per_town.values())
assert {n:r['votes'] for n,r in cp.items()}==cv
identity={r[1]:(r[2],r[3],r[6]) for r in cr}
assert {r[1]:r[0]=='◎' for r in cr}=={n:r['elected'] for n,r in cp.items()}
assert {n:(a[0],a[2]) for n,a in identity.items()}==tv_identity
assert [(r[2],num(r[4])) for r in cr if r[0]=='◎']==[(winners[0][0],num(winners[0][1]))]
ids={n:r['candidateId'] for n,r in cp.items()}
def convert(v):return {ids[n]:a for n,a in v.items()}
simp=str.maketrans('鄉鎮員線東萬鹽園頭溪莊埤埔壇興','乡镇员线东万盐园头溪庄埤埔坛兴')
vil=defaultdict(list); stations=[]; checks=[]; unresolved=[]
for t,town in towns.items():
 sfile,ss=table('SC',t)
 tfile,tt=table('TC',t)
 stot=stats(ss[0]); tvot=votes(tt)
 assert ss[0][0]=='總計' and stot==per_town[town] and sumdict(stats(r) for r in ss[1:])==stot
 old={str(r['number']):r['votes'] for r in P if r['level']=='town' and r['town']==town.translate(simp)}
 oldstats=[r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='彰化县' and r['town']==town.translate(simp)]
 if len(oldstats)!=1 or old!=tvot:raise ValueError(town,old,tvot,oldstats)
 assert {k:oldstats[0][k] for k in keys}==stot
 local=[]
 for rr in ss[1:]:
  sn=rr[0].zfill(4)
  m=station_scope[sn]
  assert m['town']==town
  f,a=table('TC',t,sn)
  assert identity=={r[1]:(r[2],r[3],r[6]) for r in a}
  sv=votes(a); stat=stats(rr); valid(stat,sv)
  unit=(town,m['rawVillage'])
  vc=villids.get(unit)
  obj={'electionDate':'2026-11-28','office':'mayor','electorate':'regional','countyCode':co,'contestId':'mayor:'+co,'town':town,'townCecId':t,'station':sn,'statistics':stat,'candidateVotes':convert(sv),'source':{'votePage':f,'statisticsPage':sfile,'statisticsRow':sn,'scope':str(notice),'sheet':m['sheet'],'odsRow':m['row'],'scopePdfPage':pages[sn]},'rawVillage':m['rawVillage'],'rawNeighbors':m['rawNeighbors']}
  if vc:
   obj['villageCecId']=vc
   obj['referenceMapId']=co+t+vc
   vil[unit].append(obj)
  else:unresolved.append(obj)
  local.append(obj);stations.append(obj)
 assert sumdict(x['candidateVotes'] for x in local)==convert(tvot)
 checks.append({'town':town,'stations':len(local),'statistics':stot,'candidateVotes':convert(tvot),'statisticsSource':sfile,'voteSource':tfile})
assert len(stations)==len({r['station'] for r in stations})==1087
assert len(ids)==4
assert set(station_scope)=={r['station'] for r in stations}
assert sumdict(r['statistics'] for r in stations)==county_stats and sumdict(r['candidateVotes'] for r in stations)==convert(cv)
vs=[]; differences=[]; matched=0
for (town,v),group in sorted(vil.items()):
 stat=sumdict(r['statistics'] for r in group)
 result=sumdict(r['candidateVotes'] for r in group)
 valid(stat,result)
 dif={n:{'wholeStationSum':result[cid],'taiwanVotesPrinted':tv[town,v,n]} for n,cid in ids.items() if result[cid]!=tv[town,v,n]}
 o={'electionDate':'2026-11-28','office':'mayor','electorate':'regional','countyCode':co,'contestId':'mayor:'+co,'town':town,'townCecId':group[0]['townCecId'],'village':v,'villageCecId':villids[town,v],'referenceMapId':group[0]['referenceMapId'],'statistics':stat,'candidateVotes':result,'stationNumbers':[x['station'] for x in group]}
 if dif:differences.append({**o,'candidateDifferences':dif})
 else:vs.append(o)
 matched+=len(ids)-len(dif)
if not (unresolved or differences or set(villids)-set(vil)):
 assert sumdict(r['statistics'] for r in vs)==county_stats
 assert sumdict(r['candidateVotes'] for r in vs)==convert(cv)
print('Summary',len(stations),len(vs),len(differences),len(unresolved),len(set(villids)-set(vil)),matched,flush=True)
print('Affected',[(r['town'],r['village'],r['candidateDifferences']) for r in differences][:20],[(r['station'],r['rawVillage']) for r in unresolved][:20],flush=True)
out=Path('out');out.mkdir(exist_ok=True)
pack(out/'station-returns.json.gz',stations)
pack(out/'village-returns.json.gz',vs)
pack(out/'source-manifest.json.gz',sources)
pack(out/'reference-map-ids.json.gz',reference)
dump(out/'crosscheck.json',{'taskId':'village-scope:mayor:2026:彰化县','countyStatistics':county_stats,'candidateIdsByBallotNumber':ids,'candidateRaw':identity,'countyCandidateVotes':convert(cv),'precinctCount':len(stations),'precinctCandidateCells':len(stations)*len(ids),'precinctStatisticsCells':len(stations)*len(keys),'villageCount':len(vs),'villageCandidateCells':len(vs)*len(ids),'villageStatisticsCells':len(vs)*len(keys),'villageDifferences':differences,'unresolved':unresolved,'expectedRosterOnly':[list(x) for x in sorted(set(villids)-set(vil))],'townChecks':checks,'mainFieldsMatched':(len(towns)+1)*(len(keys)+len(ids)),'taiwanVotesMatchedCandidateCells':matched,'countyStatisticsSource':sf,'countyCandidateSource':cf,'parentHistorySha256':sha256(Path(sys.argv[1]).read_bytes()).hexdigest(),'referenceMapMatches':len(reference),'referenceMapSha256':sha256(mapfile.read_bytes()).hexdigest(),'officialWinner':{'name':winners[0][0],'votes':num(winners[0][1]),'pdfPage':2},'boundaryStatus':'reference map IDs only; no election-date geometry asserted'})
