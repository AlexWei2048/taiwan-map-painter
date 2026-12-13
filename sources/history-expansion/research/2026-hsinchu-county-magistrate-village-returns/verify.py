"""Rebuild the 2026 Hsinchu County mayor station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
import csv,json,gzip,re,sys

CO='10004'
TOWN={'010': ('竹北市', '竹北市'), '020': ('竹東鎮', '竹东镇'), '030': ('新埔鎮', '新埔镇'), '040': ('關西鎮', '关西镇'), '050': ('湖口鄉', '湖口乡'), '060': ('新豐鄉', '新丰乡'), '070': ('芎林鄉', '芎林乡'), '080': ('橫山鄉', '横山乡'), '090': ('北埔鄉', '北埔乡'), '100': ('寶山鄉', '宝山乡'), '110': ('峨眉鄉', '峨眉乡'), '120': ('尖石鄉', '尖石乡'), '130': ('五峰鄉', '五峰乡')}
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'voter.json':'tbox/voter.json','01.json':'tbox/10004/0110004.json','neighbor.json':'tbox/10004/0110004_deptLiNeighbor.json','villages.json':'dist/10004_deptLi.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 name=Path(p).name
 if name in scope_paths:
  source[name]={'url':INFO+scope_paths[name],'sha256':sha256(b).hexdigest()}
 return json.loads(b)
assert {x['voterCode']:x['voterName'] for x in j('raw/scope/voter.json')['voters']}['01']=='一般選舉人'
vill={}; li={}; nb={}; overlap=[]
for d in j('raw/scope/villages.json')['depts']:
 assert d['deptName']==TOWN[d['deptCode']][0]
 for v in d['lis']: li[d['deptCode'],v['liCode']]=v['liName']
for d in j('raw/scope/neighbor.json')['depts']:
 for v in d['lis']: nb[d['deptCode'],v['liCode']]=(v['liName'],v['neighbors'])
for d in j('raw/scope/01.json')['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert nb[key]==(v['liName'],[x['neighbor'] for x in v['tboxs']])
  if key in li: assert li[key]==v['liName']
  seen=defaultdict(list)
  for s in v['tboxs']:
   id=s['tboxNo']
   assert s['ScopeLiName']==v['liName'],(key,s)
   assert id not in vill
   vill[id]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighborRaw':[s['neighbor']],'source':'01.json','voterCode':'01'}
   for tok in s['neighbor'].split(','):
    z=re.fullmatch(r'(\d+)(?:-(\d+))?',tok.strip())
    if z:
     lo,hi=z.groups()
     for x in range(int(lo),int(hi or lo)+1):seen[x].append(id)
  overlap.extend({'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighbor':x,'stations':ss} for x,ss in seen.items() if len(ss)>1)
assert set(vill)=={f'{i:04d}' for i in range(1,493)}
assert len(li)==len(nb)==193
assert set(nb)=={(v['townCecId'],v['villageCecId']) for v in vill.values()}
extra={}
assert {k:nb[k][0] for k in nb.keys()-li.keys()}==extra and li.keys()<=nb.keys()
maps={r['id']:r for r in j(sys.argv[2]) if r['county']=='新竹县'}
assert len(maps)==193 and set(maps)=={CO+t+v for t,v in nb}
norm={ord(pair[0]):pair[1] for pair in '寶宝 場场 聯联 園园 軟软 員员 崠崠 寧宁 鷄鸡 愛爱 關关 鳴鸣 錦锦 長长 嶺岭 鏡镜 羅罗 鳳凤 勝胜 陸陆 橫横 巒峦 來来 傳传 內内 勢势 國国 圍围 塗涂 壽寿 宮宫 寬宽 層层 峯峰 崙仑 師师 廠厂 後后 復复 昇升 東东 榮荣 樂乐 樹树 橋桥 權权 歸归 溝沟 滿满 瀨濑 灣湾 獅狮 甕瓮 疊叠 結结 網网 緞缎 繻𦈡 義义 腳脚 興兴 舊旧 舘馆 華华 蔦茑 蘇苏 蘭兰 見见 觸触 試试 豐丰 貴贵 賢贤 過过 達达 鄉乡 鎮镇 門门 開开 間间 陽阳 雙双 雲云 頂顶 順顺 頭头 魚鱼 鰲鳌 龍龙'.split()}
ref=[]
for (t,v),(n,_) in sorted(nb.items()):
 k=CO+t+v
 r=maps[k]
 assert (r['townId'],r['town'],r['name'])==(CO+t,TOWN[t][1],n.translate(norm)),(r['name'],n)
 ref.append({'townCecId':t,'villageCecId':v,'cecTown':TOWN[t][0],'cecVillage':n,'referenceMapId':k,'referenceTown':r['town'],'referenceVillage':r['name'],'inStandaloneVillageDirectory':(t,v) in li})
def num(v):return int(v.replace(',',''))
def read(k,t='000',s='0000'):
 p=f'{k}/{CO}00{t}000{s}.html'
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹縣' in title and ('候選人得票數' if k=='TC' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
 source[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 table=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
 assert table
 return f,table
def votes(tab):
 assert all(len(r)==7 for r in tab)
 out={r[1]:{'rawName':r[2],'gender':r[3],'votes':num(r[4]),'recommendation':r[6]} for r in tab}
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
f,rr=read('TC')
names=votes(rr)
p=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='新竹县' and r['level']=='county']
p={str(r['number']):r for r in p}
assert set(p)==set(names)
to_id={n:x['candidateId'] for n,x in p.items()}
cf,cr=read('SC')
assert cr[0][0]=='總計' and len(cr)==14 and all(len(r)==6 for r in cr)
county_by_town={r[0]:stats(r) for r in cr[1:]}
assert set(county_by_town)=={n[0] for n in TOWN.values()} and add(county_by_town.values())==stats(cr[0])
assert {r[1]:(r[0]=='◎') for r in rr}=={n:p[n]['elected'] for n in p}
assert {r['rawName'].translate(str.maketrans('鄭瑩','郑莹')) for r in names.values()}=={r['name'] for r in p.values()}
county_votes={to_id[n]:r['votes'] for n,r in names.items()}
assert county_votes=={r['candidateId']:r['votes'] for r in p.values()}
notice_pages=j('notice-page-index.json')
st=[]; vis=[]; checks=[]
for t,(town,town_short) in TOWN.items():
 sf,ss=read('SC',t)
 assert ss[0][0]=='總計' and all(len(r)==6 for r in ss)
 bys={r[0]:stats(r) for r in ss[1:]}
 assert len(bys)==len(ss)-1 and set(bys)=={s for s,x in vill.items() if x['townCecId']==t}
 assert add(bys.values())==stats(ss[0])==county_by_town[town]
 tf,tr=read('TC',t)
 townvotes={to_id[n]:r['votes'] for n,r in votes(tr).items()}
 main_rows=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='新竹县' and r['level']=='town' and r['town']==town_short]
 assert len(main_rows)==len(names) and {r['candidateId']:r['votes'] for r in main_rows}==townvotes
 pf=[r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='新竹县' and r['town']==town_short]
 assert len(pf)==1 and {x:pf[0][x] for x in KEYS}==stats(ss[0])
 byv={}
 for sn,q in sorted(bys.items()):
  a=vill[sn]
  vf,vr=read('TC',t,sn)
  vv=votes(vr)
  assert {n:{k:v for k,v in r.items() if k!='votes'} for n,r in vv.items()}=={n:{k:v for k,v in r.items() if k!='votes'} for n,r in names.items()},vf
  converted={to_id[n]:r['votes'] for n,r in vv.items()}
  check(q,converted)
  common={'electionDate':'2026-11-28','office':'mayor','electorate':'regional','countyCode':CO,'contestId':'mayor:'+CO,'town':town,'townCecId':t,'village':a['village'],'villageCecId':a['villageCecId'],'referenceMapId':CO+t+a['villageCecId']}
  st.append({**common,'unit':'precinct','station':sn,'statistics':q,'candidateVotes':converted,'source':{'votePage':vf,'statsPage':sf,'statsRow':sn,'scopeFile':'01.json','voterCode':'01','scopeNoticePage':notice_pages[sn]['page']},'neighborRaw':a['neighborRaw'],'printedNeighborScope':notice_pages[sn]['printedNeighborNormalized'],'neighborComparison':notice_pages[sn]['neighborComparison']})
  byv.setdefault(a['villageCecId'],[]).append(st[-1])
 batch=[]
 for k,ll in sorted(byv.items()):
  x,y=add_group(ll)
  check(x,y)
  batch.append({**{z:ll[0][z] for z in common},'unit':'village','stationNumbers':[r['station'] for r in ll],'statistics':x,'candidateVotes':y,'method':'whole-station rollup using 2026 local-election CEC general-elector scope; candidate totals agree with published village CSV'})
 assert add_group(batch)==(stats(ss[0]),townvotes)==add_group([r for ll in byv.values() for r in ll])
 vis.extend(batch)
 checks.append({'town':town,'villageCount':len(batch),'stations':len(bys),'statistics':stats(ss[0]),'candidateVotes':townvotes,'statisticsSource':sf,'votesSource':tf,'mainFieldsMatched':4+len(names)})
cc=[r for r in main['contests'] if r['contest_id']=='mayor:'+CO]
assert len(cc)==1 and add_group(st)==add_group(vis)==({k:cc[0][k] for k in KEYS},county_votes)
assert {k:cc[0][k] for k in KEYS}==stats(cr[0])
assert len(st)==492 and len(vis)==193 and len(source)==524
evidence=j('sources.json')
tv=evidence['taiwanvotes']['candidateVotesByNumber']
assert {k:r['votes'] for k,r in names.items()}==tv
tv_file=Path('raw/taiwanvotes-candidate.csv')
assert sha256(tv_file.read_bytes()).hexdigest()==evidence['taiwanvotes']['sha256']
assert sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==evidence['parent']['sha256']
assert sha256(Path(sys.argv[2]).read_bytes()).hexdigest()==evidence['reference']['sha256']
tv_rows={}
with tv_file.open(encoding='utf-8-sig',newline='') as fp:
 for row in csv.DictReader(fp):
  assert (row['選舉名稱'],row['屆期'],row['縣市'],row['選區'])==('2026年縣市長選舉','2026','新竹縣','新竹縣')
  no=row['號次']
  assert row['候選人']==names[no]['rawName'] and row['政黨']==names[no]['recommendation']
  k=row['鄉鎮市區'],row['村里'],no
  assert k not in tv_rows
  tv_rows[k]=num(row['得票數'])
assert tv_rows=={(r['town'],r['village'],n):r['candidateVotes'][z] for r in vis for n,z in to_id.items()}
assert evidence['officialWinner']['votes']==names['1']['votes'] and evidence['officialWinner']['name']==names['1']['rawName']
assert set(vill)==set(notice_pages) and all((v['village'],v['neighborRaw'][0])==(notice_pages[k]['village'],notice_pages[k]['onlineNeighborRaw']) for k,v in vill.items())
assert {k for k,v in notice_pages.items() if v['neighborComparison']!='same'}==set('0210 0211 0212 0213 0214 0216 0217 0218 0219'.split())
def dump(path,obj):
 Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
for target,items in [('station-returns',st),('village-returns',vis)]:
 Path(target+'.json.gz').write_bytes(gzip.compress(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'stationRecords':len(st),'villageRecords':len(vis),'stationCandidateCells':len(st)*len(names),'villageCandidateCells':len(vis)*len(names),'stationStatisticsCells':4*len(st),'villageStatisticsCells':4*len(vis),'projectMainFieldsMatched':(1+len(TOWN))*(4+len(names))}
dump('crosscheck.json',{'metrics':metrics,'checks':checks,'countyStatistics':add_group(vis)[0],'countyCandidateVotes':county_votes,'candidateSource':f,'candidateRaw':names,'neighborNumberRepeats':overlap,'bulletinMoreSpecificScopeStations':sorted(k for k,v in notice_pages.items() if v['neighborComparison']!='same'),'standaloneDirectoryOmissions':[{'townCecId':t,'villageCecId':v,'name':extra[t,v]} for t,v in sorted(extra)],'referenceMapMatches':len(ref),'taiwanvotesCandidateCellsMatched':len(tv_rows),'verification':'CEC arithmetic and project totals plus CEC-derived TaiwanVotes village candidate counts. No independent three-source reconciliation; reference map IDs only, not election-date boundary'})
dump('source-manifest.json',source)
dump('reference-match.json',{'rows':ref,'role':'reference only; no historical boundaries established'})
print(metrics)
print(add_group(vis)[0],county_votes)
print('All 492 ballot-return stations, official bulletin scopes, 193 reference IDs and all 579 TaiwanVotes candidate cells checked.')
