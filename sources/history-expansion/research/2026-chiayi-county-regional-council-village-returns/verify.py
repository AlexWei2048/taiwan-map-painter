"""Rebuild the 2026 Chiayi County regional council station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
D={1:['110','010','120'],2:['050','070'],3:['040','060','150'],4:['020','080','090'],5:['030','100'],6:['130','140','160','170','180']}
def path(k,d,t='000',s='0000'):return f'{k}/10010{d:02}{t}000{s}.html' 
import csv,json,gzip,re,sys,subprocess

CO='10010'
TOWN={'010': ('太保市', '太保市'), '020': ('朴子市', '朴子市'), '030': ('布袋鎮', '布袋镇'), '040': ('大林鎮', '大林镇'), '050': ('民雄鄉', '民雄乡'), '060': ('溪口鄉', '溪口乡'), '070': ('新港鄉', '新港乡'), '080': ('六腳鄉', '六脚乡'), '090': ('東石鄉', '东石乡'), '100': ('義竹鄉', '义竹乡'), '110': ('鹿草鄉', '鹿草乡'), '120': ('水上鄉', '水上乡'), '130': ('中埔鄉', '中埔乡'), '140': ('竹崎鄉', '竹崎乡'), '150': ('梅山鄉', '梅山乡'), '160': ('番路鄉', '番路乡'), '170': ('大埔鄉', '大埔乡'), '180': ('阿里山鄉', '阿里山乡')}
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'voter.json':'tbox/voter.json','0110010.json':'tbox/10010/0110010.json','0110010_deptLiNeighbor.json':'tbox/10010/0110010_deptLiNeighbor.json','10010_deptLi.json':'dist/10010_deptLi.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 name=Path(p).name
 if name in scope_paths:
  source[name]={'url':INFO+scope_paths[name],'sha256':sha256(b).hexdigest()}
 return json.loads(b)
ev=j('sources.json')
def assert_sha(file,key):
 assert sha256(Path(file).read_bytes()).hexdigest()==ev[key]['sha256'],file
for file,key in ((sys.argv[1],'parent'),('scope-json.tgz','scopeArchive'),('notice-page-index.json','noticePageIndex'),('reference-match.json','reference'),('law.pdf','legal'),('winners.pdf','winners'),('taiwanvotes-candidate.csv','taiwanvotes')):
 assert_sha(file,key)
assert {x['voterCode']:x['voterName'] for x in j('scope/voter.json')['voters']}['01']=='一般選舉人'
nb={(t['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for t in j('scope/0110010_deptLiNeighbor.json')['depts'] for v in t['lis']}
notice=j('notice-page-index.json')
vill={}
for t in j('scope/0110010.json')['depts']:
 for v in t['lis']:
  key=t['deptCode'],v['liCode']
  assert nb[key]==(v['liName'],[q['neighbor'] for q in v['tboxs']])
  for b in v['tboxs']:
   sid=b['tboxNo']; row=notice[sid]
   assert sid not in vill and b['ScopeLiName']==v['liName']==row['village'] and b['neighbor']==row['onlineNeighborRaw']
   vill[sid]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighborRaw':[b['neighbor']],'scopeNoticePage':row['page']}
assert set(vill)==set(notice)=={f'{i:04d}' for i in range(1,541)}
ref=j('reference-match.json')['rows']
assert len(ref)==len(nb)==358
assert {(r['townCecId'],r['villageCecId']):r['cecVillage'] for r in ref}=={k:z[0] for k,z in nb.items()}
ref_ids={(r['townCecId'],r['villageCecId']):r['referenceMapId'] for r in ref}
assert len(set(ref_ids.values()))==358
def num(v):return int(v.replace(',',''))
def read(k,d,t='000',s='0000'):
 p=path(k,d,t,s)
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '嘉義縣 縣議員選舉' in title and f'第{d}選舉區' in title and ('候選人得票數' if k=='T1' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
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
lawpage=pdf('law.pdf')[9]
pats=list(re.finditer(r'第([1-7])選舉區',lawpage))[:7]
assert [int(r[1]) for r in pats]==list(range(1,8))
ld={}
for i,(d,ts) in enumerate(D.items()):
 line_start=lawpage.rfind('\n',0,pats[i].start())+1
 prev_start=lawpage.rfind('\n',0,line_start-1)+1 if line_start else 0
 block=lawpage[prev_start:pats[i+1].start()]
 ordered=sorted(((block.index(TOWN[t][0]),TOWN[t][0]) for t in ts))
 nums=re.search(r'(?<![\d,])([\d]+)\s+(\d+)\s+([\d,]+)',block)
 assert [name for _,name in ordered]==[TOWN[t][0] for t in ts] and nums
 ld[str(d)]={'townCecIds':ts,'officialTownNames':[TOWN[t][0] for t in ts], 'seats':int(nums[1]),'womenReserved':int(nums[2]),'page':10}
assert re.search(r'嘉義縣之山地原住民\s+1\s+0\s+6,111,000',lawpage)
raw_w=[]; region=False
for pg,content in enumerate(pdf('winners.pdf'),1):
 for line in content.splitlines():
  if '嘉義縣第 21 屆議員選舉當選人名單' in line:region=True
  if region and '屏東縣第 21 屆議員選舉當選人名單' in line:region=False
  if region:
   m=re.fullmatch(r'(?:第\s*\d+\s*選舉區)?\s*(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*',line)
   if m:raw_w.append({'name':m[1],'gender':m[2],'recommendation':m[3],'votes':num(m[4]),'page':pg})
assert len(raw_w)==37 and raw_w[-1]['name']=='武清山' and raw_w[-1]['votes']==2118
e={'legal':{**ev['legal'],'districts':ld},'winners':{**ev['winners'],'rows':[]}}
wv=0
for d in D:
 for row in raw_w[wv:wv+ld[str(d)]['seats']]:
  e['winners']['rows'].append({**row,'district':d})
 wv+=ld[str(d)]['seats']
assert wv==36 and {r['page'] for r in e['winners']['rows']}=={23,24,25}
st=[];vis=[];results=[];used=set();differences=[]
for d,ts in D.items():
 cid=f'council:{CO}:{d:02}'
 c,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 law=e['legal']['districts'][str(d)]
 assert ts==law['townCecIds'] and law['officialTownNames']==[TOWN[t][0] for t in ts]
 assert set(TOWN[t][1] for t in ts)=={a for s in c['scope_names'] for a in s.split('、')},(cid,c['scope_names'])
 assert (c['seats'],c['reserved_seats'])==(law['seats'],law['womenReserved'])
 df,dr=read('T1',d)
 names=votes(dr)
 pair=lambda a:(re.sub(r'\s+','',a['rawName']),a['gender'],a['recommendation'].replace('無黨籍及未經政黨推薦','無'),a['votes'])
 announced={(w['name'],w['gender'],w['recommendation'],w['votes']) for w in e['winners']['rows'] if w['district']==d}
 assert len(announced)==law['seats'] and announced=={pair(a) for a in names.values() if a['markRaw']},(d,announced,{pair(a) for a in names.values() if a['markRaw']})
 flds=[r for r in main['rows'] if r['type']=='council' and r['county']=='嘉义县' and r['district']==c['district_name'] and r['level']=='district' and r['electorate']=='regional']
 byn={str(r['number']):r for r in flds}
 assert len(byn)==len(flds)==len(names)
 assert {n:(a['votes'],a['elected']) for n,a in byn.items()}=={n:(a['votes'],bool(a['markRaw'])) for n,a in names.items()}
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
  assert set(stats_by_station)=={s for s,x in vill.items() if x['townCecId']==t} and len(stats_by_station)==len(sr)-1,(d,t)
  ut=[r for r in main['rows'] if r['type']=='council' and r['county']=='嘉义县' and r['district']==c['district_name'] and r['level']=='town' and r['town']==normtown and r['electorate']=='regional']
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
   row={**base,'unit':'precinct','station':sid,'statistics':stat,'candidateVotes':ballot,'neighborRaw':g['neighborRaw'],'source':{'votePage':vf,'statsPage':sf,'statsRow':sid,'scopeFile':'0110010.json','voterCode':'01','scopeNoticePage':g['scopeNoticePage'],'scopeSourcePR':769}}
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
 for k,x in totals.items():
  if c[k]!=x:
   differences.append({'contestId':cid,'field':k,'projectMain':c[k],'officialSum':x,'source':'CEC ST township totals; each town reconciles to precincts'})
 results.append({'contestId':cid,'stats':totals,'candidates':names,'districtVotePage':df,'townChecks':checks,'seats':law['seats'],'womenReserved':law['womenReserved'],'officialRegisteredEvidence':{'field':'registered_voters','oldValue':c['registered_voters'],'currentMainSource':c.get('registered_voters_source'),'officialValue':totals['registered_voters'],'sumsFrom':registeredSources},'certifiedWinners':len(announced),'mainFieldsCompared':6+2*len(names)+sum(a['mainComparedFields'] for a in checks)})
assert used==set(vill) and len(st)==540 and len(vis)==358 and len(source)==585
by_c={r['contestId']:r['candidates'] for r in results}
tv_rows={}
with Path('taiwanvotes-candidate.csv').open(encoding='utf-8-sig',newline='') as f:
 for r in csv.DictReader(f):
  assert (r['選舉名稱'],r['屆期'],r['縣市'])==('2026年縣市議員選舉','2026','嘉義縣')
  m=re.fullmatch(r'嘉義縣第(0[1-6])選舉區',r['選區']);assert m,r['選區']
  c='council:10010:'+m[1];n=r['號次']; q=by_c[c][n]
  name=lambda x:re.sub(r'\s+','',x)
  assert (name(r['候選人']),r['政黨'])==(name(q['rawName']),q['recommendation']),(c,n,r,q)
  k=(c,r['鄉鎮市區'],r['村里'],n)
  assert k not in tv_rows
  tv_rows[k]=num(r['得票數'])
proj_id_to_no={r['candidateId']:str(r['number']) for r in main['rows'] if r['type']=='council' and r['county']=='嘉义县' and r['electorate']=='regional'}
expected_tv={(u['contestId'],u['town'],u['village'],proj_id_to_no[k]):v for u in vis for k,v in u['candidateVotes'].items()}
assert set(tv_rows)==set(expected_tv) and len(tv_rows)==3076,(set(tv_rows)-set(expected_tv),set(expected_tv)-set(tv_rows))
assert tv_rows==expected_tv,[(k,tv_rows[k],v) for k,v in expected_tv.items() if tv_rows[k]!=v]
def dump(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
for n,items in [('station-returns',st),('village-returns',vis)]:
 Path(n+'.json.gz').write_bytes(gzip.compress(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'districts':len(results),'towns':sum(len(r['townChecks']) for r in results),'candidates':sum(len(r['candidates']) for r in results),'stations':len(st),'villages':len(vis),'stationCandidateCells':sum(len(r['candidateVotes']) for r in st),'villageCandidateCells':sum(len(r['candidateVotes']) for r in vis),'stationStatisticCells':len(st)*4,'villageStatisticCells':len(vis)*4,'mainComparedFields':sum(r['mainFieldsCompared'] for r in results),'mainDifferences':len(differences),'certifiedWinners':sum(r['certifiedWinners'] for r in results),'countyRegionalStatistics':add_group(vis)[0]}
dump('crosscheck.json',{'metrics':metrics,'districtChecks':results,'differences':differences,'taiwanvotesVillageCandidateCellsMatched':len(tv_rows),'independentSources':{'nccu':'no corresponding 2026 item in published catalog','taiwanvotes':'record, CEC-derived comparison not independent tally'},'boundary':'map reference only'})
dump('source-manifest.json',source)
dump('legal-evidence.json',e)
print(metrics)
