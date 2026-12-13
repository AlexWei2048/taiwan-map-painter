"""Rebuild Changhua 2026 township-executive precinct and village evidence.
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
 assert '彰化縣' in title and '鄉鎮市長選舉' in title and ('候選人得票數' if kind=='TD' else '選舉概況') in title and (t=='000' or towns[t] in title),(path,title)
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
provenance(winner,'https://web.cec.gov.tw/api/file/604b53fc-f7a5-41ee-aef5-2a26459f3b02.pdf','彰選一字第1153150270號，PDF第1–2頁')
wm={}
for page,town,name,count in csv.reader(open('winners.tsv'),delimiter='\t'):
 assert town not in wm
 wm[town]={'page':int(page),'rawName':name,'votes':int(count)}
assert set(wm)==set(towns.values()) and Counter(v['page'] for v in wm.values())=={1:15,2:11}
aliases={'黄永欽':'黃永欽','凃俊任':'涂俊任','許豊麟':'許豐麟'}
tvfile=root/'tv-town.csv'
provenance(tvfile,'https://taiwanvotes.tw/data/csv/%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7_2026_%E5%BD%B0%E5%8C%96%E7%B8%A3.csv','2026年鄉鎮市長選舉 彰化縣村里候選人票')
tv={};ti={}
for r in csv.DictReader(tvfile.open(encoding='utf-8-sig')):
 assert (r['選舉名稱'],r['屆期'],r['縣市'],r['選區'])==('2026年鄉鎮市長選舉','2026','彰化縣',r['鄉鎮市區'])
 k=(r['鄉鎮市區'],r['村里'],r['號次'])
 assert k not in tv
 tv[k]=num(r['得票數'])
 a=(r['候選人'],r['政黨'],r['當選註記']=='*')
 assert ti.setdefault((k[0],k[2]),a)==a
assert {(a,b) for a,b,_ in tv}==set(villids)
main=read(sys.argv[1])
P=[r for r in main['rows'] if r['type']=='township' and r['county']=='彰化县']
assert len(P)==56
ct=[r for r in main['contests'] if r['election_id']=='2026-township' and r['county_name']=='彰化县']
assert len(ct)==26
oldct={r['contest_id']:r for r in ct}
simp=str.maketrans('鄉鎮員線東萬鹽園頭溪莊埤埔壇興','乡镇员线东万盐园头溪庄埤埔坛兴')
ms={r['station']:r for r in json.loads(gzip.decompress(Path('mayor.json.gz').read_bytes()))}
check_hash('mayor.json.gz',external['previousResearch']['sha256'])
assert ms.keys()==station_scope.keys()
sf,sr=table('SD')
assert len(sr)==26 and {r[0] for r in sr}==set(towns.values())
county_by_town={r[0]:stats(r) for r in sr}
cs=sumdict(county_by_town.values())  # county SD lists 26 contests and no total row
precincts=[]; villages=[]; checks=[]; variants=[]; deltas=[]; unassigned=[]; conflicts=[]; checked_tv=0
for t,town in towns.items():
 cid=f'township:{co}:{co+t}'
 c=oldct[cid];assert c['seats']==1 and c['scope_names']==[town.translate(simp)]
 sfile,ss=table('SD',t)
 tfile,tt=table('TD',t)
 stot=stats(ss[0]); tvot=votes(tt); valid(stot,tvot)
 assert ss[0][0]=='總計' and stot==county_by_town[town] and sumdict(stats(r) for r in ss[1:])==stot
 assert {k:c[k] for k in keys}==stot
 old={str(r['number']):r for r in P if r['town']==town.translate(simp)}
 assert {n:r['votes'] for n,r in old.items()}==tvot
 ids={n:r['candidateId'] for n,r in old.items()}
 conv=lambda v:{ids[n]:v[n] for n in ids}
 ident={r[1]:(r[2],r[3],r[6]) for r in tt}
 assert {r[1]:r[0]=='◎' for r in tt}=={n:r['elected'] for n,r in old.items()}
 ce=[r for r in tt if r[0]=='◎'];assert len(ce)==1
 z=ce[0];w=wm[town]
 assert aliases.get(z[2],z[2])==w['rawName'] and num(z[4])==w['votes'],(town,w,z)
 if z[2]!=w['rawName']:variants.append({'town':town,'ballotNumber':z[1],'officialHtmlRaw':z[2],'winnerNoticeRaw':w['rawName'],'winnerNoticePage':w['page']})
 for n,(nm,sex,party) in ident.items():
  tname,tp,won=ti[town,n]
  assert (aliases.get(tname,tname),tp,won)==(aliases.get(nm,nm),party,old[n]['elected']),(town,n,ti[town,n],ident[n])
 vv=defaultdict(list); cur=[]
 for rr in ss[1:]:
  sn=rr[0].zfill(4)
  m=station_scope[sn]
  assert (m['town'],m['rawVillage'],str(m['rawNeighbors']))==(town,ms[sn]['rawVillage'],str(ms[sn]['rawNeighbors']))
  vf,vr=table('TD',t,sn)
  sv=votes(vr); stat=stats(rr); valid(stat,sv)
  assert {r[1]:(r[2],r[3],r[6]) for r in vr}==ident
  obj={'electionDate':'2026-11-28','office':'township','electorate':'regional','countyCode':co,'contestId':cid,'unit':'precinct','town':town,'townCecId':t,'station':sn,'statistics':stat,'candidateVotes':conv(sv),'sources':{'votes':vf,'statistics':sfile,'row':sn,'scope':str(notice),'scopeSheet':m['sheet'],'scopeRow':m['row'],'scopePdfPage':pages[sn]},'rawVillage':m['rawVillage'],'rawNeighbors':m['rawNeighbors']}
  vc=villids.get((town,m['rawVillage']))
  if vc:
   obj['villageCecId']=vc;obj['referenceMapId']=co+t+vc
   vv[m['rawVillage']].append(obj)
  else:unassigned.append(obj)
  cur.append(obj);precincts.append(obj)
  oldreg=ms[sn]['statistics']['registered_voters']
  newreg=stat['registered_voters']
  if oldreg!=newreg:deltas.append({'town':town,'station':sn,'magistrateRegistered':oldreg,'townshipExecutiveRegistered':newreg,'difference':newreg-oldreg})
 assert sumdict(r['candidateVotes'] for r in cur)==conv(tvot)
 assert sumdict(r['statistics'] for r in cur)==stot
 for v,items in sorted(vv.items()):
  st=sumdict(r['statistics'] for r in items);votesum=sumdict(r['candidateVotes'] for r in items);valid(st,votesum)
  o={'electionDate':'2026-11-28','office':'township','electorate':'regional','countyCode':co,'contestId':cid,'unit':'village','town':town,'townCecId':t,'village':v,'villageCecId':villids[town,v],'referenceMapId':items[0]['referenceMapId'],'stationNumbers':[k['station'] for k in items],'statistics':st,'candidateVotes':votesum}
  dif={n:{'wholeStationRollup':votesum[x],'taiwanVotes':tv.get((town,v,n))} for n,x in ids.items() if votesum[x]!=tv.get((town,v,n))}
  checked_tv+=len(ids)-len(dif)
  if dif:conflicts.append({**o,'differences':dif})
  else:villages.append(o)
 checks.append({'town':town,'contestId':cid,'precinctCount':len(cur),'statistics':stot,'candidateVotes':conv(tvot),'candidateIdentity':ident,'winnerNotice':w,'statisticsSource':sfile,'candidateSource':tfile})
assert len(precincts)==len({r['station'] for r in precincts})==1087
assert set(station_scope)=={r['station'] for r in precincts}
assert sumdict(r['statistics'] for r in precincts)==cs
missing=sorted(set(villids)-{(v['town'],v['village']) for v in villages+conflicts})
if not (unassigned or conflicts or missing):
 assert sumdict(r['statistics'] for r in villages)==cs
 assert sumdict(r['candidateVotes'] for r in villages)==sumdict(r['candidateVotes'] for r in precincts)
summary={'taskId':'village-scope:township:2026:彰化县','countyStatistics':cs,'countyStatisticsSource':sf,'townContests':len(checks),'precincts':len(precincts),'villages':len(villages),'precinctCandidateCells':sum(len(v['candidateVotes']) for v in precincts),'villageCandidateCells':sum(len(v['candidateVotes']) for v in villages),'precinctStatisticsCells':4*len(precincts),'villageStatisticsCells':4*len(villages),'matchedMainFields':len(P)+4*len(checks),'matchedTaiwanVotesCells':checked_tv,'formalWinnersMatched':len(checks),'winnerOrthographicVariants':variants,'differentRegisteredStationCount':len(deltas),'referenceMapIds':len(reference),'unassignedStations':len(unassigned),'conflictingVillages':len(conflicts),'missingVillages':len(missing)}
out=Path('out');out.mkdir(exist_ok=True)
for name,rows in [('precinct-returns',precincts),('village-returns',villages),('source-manifest',sources),('registered-difference',deltas),('reference-map-ids',reference)]:
 pack(out/(name+'.json.gz'),rows)
dump(out/'crosscheck.json',{**summary,'contests':checks,'unassigned':unassigned,'conflicts':conflicts,'missing':missing})
print(json.dumps(summary,ensure_ascii=False,indent=2))
