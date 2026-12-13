"""Rebuild the 2026 Hsinchu County regional council station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
from layout import CO,TOWN,D,D1,D2,district,path
import csv,json,gzip,re,sys,subprocess
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'01.json':'tbox/10004/0110004.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 name=Path(p).name
 if name in scope_paths:
  source[name]={'url':INFO+scope_paths[name],'sha256':sha256(b).hexdigest()}
 return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
ev=j('sources.json')
def assert_sha(file,key):
 assert sha256(Path(file).read_bytes()).hexdigest()==ev[key]['sha256'],file
for file,key in ((sys.argv[1],'parent'),(sys.argv[2],'currentMap'),('raw/scope/01.json','scope'),('prev/notice-page-index.json.gz','noticePageIndex'),('prev/reference-match.json.gz','reference'),('legal.pdf','legal'),('winners.pdf','winners'),('raw/taiwanvotes.csv','taiwanvotes')):
 assert_sha(file,key)
notice=j('prev/notice-page-index.json.gz')
vill={}; nb={}
for t in j('raw/scope/01.json')['depts']:
 for v in t['lis']:
  key=t['deptCode'],v['liCode']
  assert key not in nb
  nb[key]=v['liName']
  for b in v['tboxs']:
   sid=b['tboxNo']; row=notice[sid]
   assert sid not in vill and b['ScopeLiName']==v['liName']==row['village'] and b['neighbor']==row['onlineNeighborRaw']
   vill[sid]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'district':district(key[0],v['liName']),'neighborRaw':[b['neighbor']],'scopeNoticePage':row['page'],'bulletinNeighborScope':row['printedNeighborNormalized'],'neighborComparison':row['neighborComparison']}
assert set(vill)==set(notice)=={f'{i:04d}' for i in range(1,493)}
ref=j('prev/reference-match.json.gz')['rows']
assert len(ref)==len(nb)==193
assert {(r['townCecId'],r['villageCecId']):r['cecVillage'] for r in ref}==nb
ref_ids={(r['townCecId'],r['villageCecId']):r['referenceMapId'] for r in ref}
current={r['id']:r for r in j(sys.argv[2]) if r['county']=='新竹县'}
assert set(current)==set(ref_ids.values()) and len(current)==193
assert all((current[r['referenceMapId']]['town'],current[r['referenceMapId']]['name'])==(r['referenceTown'],r['referenceVillage']) for r in ref)
def num(v):return int(v.replace(',',''))
def read(k,d,t='000',s='0000'):
 p=path(k,d,t,s)
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹縣 縣議員選舉' in title and f'第{d}選舉區' in title and ('候選人得票數' if k=='T1' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
 source[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 table=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
 assert table
 return f,table
def votes(tab):
 assert all(len(r)==7 and r[0] in ('','◎','●') for r in tab)
 out={r[1]:{'rawName':r[2],'markRaw':r[0],'gender':r[3],'votes':num(r[4]),'recommendation':r[6]} for r in tab}
 assert len(out)==len(tab)
 return out
def stats(r): return dict(zip(KEYS,map(num,r[1:5])))
def add(seq):
 c=Counter()
 for r in seq:c.update(r)
 return dict(c)
def check(s,v):
 a,b,e,i=map(s.get,KEYS)
 assert a>=b==e+i and e==sum(v.values()),(s,v)
def add_group(units):
 return add(r['statistics'] for r in units),add(r['candidateVotes'] for r in units)
main=j(sys.argv[1])
def pdf(p):return subprocess.check_output(['pdftotext','-layout',p,'-']).decode().split('\f')
lawpage=pdf('legal.pdf')[6]
# The two Zhubei cells span multiple lines in the legal table. Isolate each by its
# first and last printed village, and validate the exact memberships, not just counts.
ld={}
strip_law=lambda t:re.sub(r'第\d+選舉區|\d+\s+\d+\s+[\d,]+|\s+','',t)
for d,first,last,expected in [(1,'竹北市尚義里','新崙里',D1),(2,'竹北市竹北里','隘口里',D2)]:
 block=lawpage[lawpage.index(first):lawpage.index(last,lawpage.index(first))+len(last)]
 names=set(re.findall(r'[一-龥]{2}里',strip_law(block)))
 assert names==expected,(d,names,expected)
for d,ts in D.items():
 m=re.search(rf'第{d}選舉區\s+(.*?)\s+(\d+)\s+(\d+)\s+([\d,]+)\s*$',lawpage,re.M)
 assert m,(d,lawpage)
 if d>2: assert m[1].split('、')==[TOWN[t][0] for t in ts],(d,m[1],ts)
 ld[str(d)]={'townCecIds':ts,'officialTownNames':[TOWN[t][0] for t in ts], 'seats':int(m[2]),'womenReserved':int(m[3]),'page':7}
 if d in (1,2):ld[str(d)]['legalVillages']=sorted(D1 if d==1 else D2)
assert sum(r['seats'] for r in ld.values())==34 and sum(r['womenReserved'] for r in ld.values())==5
raw_w=[]; region=False
for pg,content in enumerate(pdf('winners.pdf'),1):
 for line in content.splitlines():
  if '新竹縣第 21 屆議員選舉當選人名單' in line:region=True
  if not region:continue
  if re.search(r'第\s*12\s*選舉區',line):
   region=False
   break
  m=re.fullmatch(r'(?:第\s*\d+\s*選舉區)?\s*(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*',line)
  if m:raw_w.append({'name':m[1],'gender':m[2],'recommendation':m[3],'votes':num(m[4]),'page':pg})
 if not region and raw_w:break
assert len(raw_w)==34 and raw_w[-1]['name']=='王辰翔'
e={'legal':{**ev['legal'],'districts':ld},'winners':{**ev['winners'],'rows':[]}}
wv=0
for d in D:
 for row in raw_w[wv:wv+ld[str(d)]['seats']]:
  e['winners']['rows'].append({**row,'district':d})
 wv+=ld[str(d)]['seats']
assert wv==34 and {r['page'] for r in e['winners']['rows']}=={16,17}
st=[];vis=[];results=[];used=set();differences=[]
for d,ts in D.items():
 cid=f'council:{CO}:{d:02}'
 c,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 law=e['legal']['districts'][str(d)]
 assert ts==law['townCecIds'] and law['officialTownNames']==[TOWN[t][0] for t in ts]
 if d in (1,2):
  expected={r['referenceVillage'] for r in ref if r['townCecId']=='010' and r['cecVillage'] in (D1 if d==1 else D2)}
  observed={a.removeprefix('竹北市') for s in c['scope_names'] for a in s.split('、')}
  assert expected==observed,(d,expected,observed)
 else:
  assert set(TOWN[t][1] for t in ts)=={a for s in c['scope_names'] for a in s.split('、')},(cid,c['scope_names'])
 assert (c['seats'],c['reserved_seats'])==(law['seats'],law['womenReserved'])
 df,dr=read('T1',d)
 names=votes(dr)
 pair=lambda a:(re.sub(r'\s+','',a['rawName']),a['gender'],a['recommendation'].replace('無黨籍及未經政黨推薦','無'),a['votes'])
 announced={(w['name'],w['gender'],w['recommendation'],w['votes']) for w in e['winners']['rows'] if w['district']==d}
 assert len(announced)==law['seats'] and announced=={pair(a) for a in names.values() if a['markRaw']},(d,announced,{pair(a) for a in names.values() if a['markRaw']})
 flds=[r for r in main['rows'] if r['type']=='council' and r['county']=='新竹县' and r['district']==c['district_name'] and r['level']=='district' and r['electorate']=='regional']
 byn={str(r['number']):r for r in flds}
 assert len(byn)==len(flds)==len(names)
 assert {n:(a['votes'],a['elected'],a['gender']) for n,a in byn.items()}=={n:(a['votes'],bool(a['markRaw']),a['gender']) for n,a in names.items()}
 dv={byn[n]['candidateId']:r['votes'] for n,r in names.items()}
 ds=[]; dvis=[]; checks=[]; registeredSources=[]
 for t in ts:
  town,normtown=TOWN[t]
  tf,tr=read('T1',d,t)
  town_official=votes(tr)
  sf,sr=read('ST',d,t)
  assert sr[0][0]=='總計' and all(len(r)==6 for r in sr),(d,t,sr[:2])
  stats_by_station={r[0]:stats(r) for r in sr[1:]}
  registeredSources.append({'url':source[sf]['url'],'table':source[sf]['table'],'sha256':source[sf]['sha256'],'reportedTownSubtotal':stats(sr[0])['registered_voters']})
  assert set(stats_by_station)=={s for s,x in vill.items() if x['townCecId']==t and x['district']==d} and len(stats_by_station)==len(sr)-1,(d,t)
  ut=[r for r in main['rows'] if r['type']=='council' and r['county']=='新竹县' and r['district']==c['district_name'] and r['level']=='town' and r['town']==normtown and r['electorate']=='regional']
  tv={byn[n]['candidateId']:x['votes'] for n,x in town_official.items()}
  assert tv=={x['candidateId']:x['votes'] for x in ut},(d,t,tv)
  def shape(r): return {n:(x['rawName'],x['gender'],x['recommendation']) for n,x in r.items()}
  assert shape(town_official)==shape(names)
  rows=[]; groups=defaultdict(list)
  for sid,stat in sorted(stats_by_station.items()):
   assert sid not in used;used.add(sid)
   vf,vr=read('T1',d,t,sid)
   vv=votes(vr)
   assert shape(vv)==shape(names),(d,t,sid)
   ballot={byn[n]['candidateId']:x['votes'] for n,x in vv.items()}
   check(stat,ballot)
   g=vill[sid]
   idv=g['villageCecId']
   base={'electionDate':'2026-11-28','office':'council','electorate':'regional','countyCode':CO,'contestId':cid,'town':town,'townCecId':t,'village':g['village'],'villageCecId':idv,'referenceMapId':ref_ids[t,idv]}
   row={**base,'unit':'precinct','station':sid,'statistics':stat,'candidateVotes':ballot,'neighborRaw':g['neighborRaw'],'bulletinNeighborScope':g['bulletinNeighborScope'],'neighborComparison':g['neighborComparison'],'source':{'votePage':vf,'statsPage':sf,'statsRow':sid,'scopeFile':'01.json','voterCode':'01','scopeNoticePage':g['scopeNoticePage'],'scopeSourcePR':773}}
   rows.append(row);groups[idv].append(row)
  vv=[]
  for k,batch in sorted(groups.items()):
   sig,val=add_group(batch);check(sig,val)
   vv.append({**{a:batch[0][a] for a in base},'unit':'village','stationNumbers':[z['station'] for z in batch],'statistics':sig,'candidateVotes':val,'method':'whole-station rollup within legal election district; explicit general electorate scope'})
  assert add_group(rows)==add_group(vv)==(stats(sr[0]),tv)
  ds+=rows;dvis+=vv
  checks.append({'town':town,'townCecId':t,'stations':len(rows),'villages':len(vv),'statistics':stats(sr[0]),'votesPage':tf,'statsPage':sf,'mainComparedFields':len(tv)})
 st+=ds;vis+=dvis
 totals,vc=add_group(ds)
 assert add_group(dvis)==(totals,vc) and vc==dv
 if d in (1,2):assert {r['village'] for r in dvis}==set(law['legalVillages'])
 for k,x in totals.items():
  if c[k]!=x:
   differences.append({'contestId':cid,'field':k,'projectMain':c[k],'officialSum':x,'source':'CEC ST township totals; each town reconciles to precincts'})
 results.append({'contestId':cid,'stats':totals,'candidates':names,'candidateBindings':{n:{'candidateId':r['candidateId'],'existingProjectName':r['name'],'existingParty':r['party'],'existingGender':r['gender']} for n,r in byn.items()},'districtVotePage':df,'townChecks':checks,'seats':law['seats'],'womenReserved':law['womenReserved'],'officialRegisteredEvidence':{'field':'registered_voters','oldValue':c['registered_voters'],'currentMainSource':c.get('registered_voters_source'),'officialValue':totals['registered_voters'],'sumsFrom':registeredSources},'certifiedWinners':len(announced),'mainFieldsCompared':6+3*len(names)+sum(a['mainComparedFields'] for a in checks)})
assert used==set(vill) and len(st)==492 and len(vis)==193 and len(source)==532
by_c={r['contestId']:r['candidates'] for r in results}
tv_rows={}
with Path('raw/taiwanvotes.csv').open(encoding='utf-8-sig',newline='') as f:
 for r in csv.DictReader(f):
  assert (r['選舉名稱'],r['屆期'],r['縣市'])==('2026年縣市議員選舉','2026','新竹縣')
  m=re.fullmatch(r'新竹縣第(0[1-9]|1[01])選舉區',r['選區']);assert m,r['選區']
  c='council:10004:'+m[1];n=r['號次']; q=by_c[c][n]
  name=lambda x:re.sub(r'\s+','',x)
  assert (name(r['候選人']),r['政黨'])==(name(q['rawName']),q['recommendation']),(c,n,r,q)
  k=(c,r['鄉鎮市區'],r['村里'],n)
  assert k not in tv_rows
  tv_rows[k]=num(r['得票數'])
proj_id_to_no={r['candidateId']:str(r['number']) for r in main['rows'] if r['type']=='council' and r['county']=='新竹县' and r['electorate']=='regional'}
expected_tv={(u['contestId'],u['town'],u['village'],proj_id_to_no[k]):v for u in vis for k,v in u['candidateVotes'].items()}
assert set(tv_rows)==set(expected_tv) and len(tv_rows)==1103,(set(tv_rows)-set(expected_tv),set(expected_tv)-set(tv_rows))
assert tv_rows==expected_tv,[(k,tv_rows[k],v) for k,v in expected_tv.items() if tv_rows[k]!=v]
def dump(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
for n,items in [('station-returns',st),('village-returns',vis)]:
 Path(n+'.json.gz').write_bytes(gzip.compress(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'districts':len(results),'towns':len(TOWN),'districtTownSubtotals':sum(len(r['townChecks']) for r in results),'candidates':sum(len(r['candidates']) for r in results),'stations':len(st),'villages':len(vis),'stationCandidateCells':sum(len(r['candidateVotes']) for r in st),'villageCandidateCells':sum(len(r['candidateVotes']) for r in vis),'stationStatisticCells':len(st)*4,'villageStatisticCells':len(vis)*4,'mainComparedFields':sum(r['mainFieldsCompared'] for r in results),'mainMatchedFields':sum(r['mainFieldsCompared'] for r in results)-len(differences),'mainDifferences':len(differences),'certifiedWinners':sum(r['certifiedWinners'] for r in results),'countyRegionalStatistics':add_group(vis)[0]}
dump('crosscheck.json',{'metrics':metrics,'districtChecks':results,'differences':differences,'taiwanvotesVillageCandidateCellsMatched':len(tv_rows),'independentSources':{'nccu':'unchecked for matching detailed records; not a claim of no record','taiwanvotes':'record, CEC-derived comparison not independent tally'},'boundary':'map reference only'})
dump('source-manifest.json',source)
dump('legal-evidence.json',e)
print(metrics)
