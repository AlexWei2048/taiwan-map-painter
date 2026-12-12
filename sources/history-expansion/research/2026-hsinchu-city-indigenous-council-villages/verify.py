"""Research-only 2026 Hsinchu City council districts 6/7 vote and scope reconciliation."""
from pathlib import Path
from hashlib import sha256
from collections import defaultdict,Counter
from lxml import html
import gzip,json,sys
BASE='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
MAYOR='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/5fc0610a0639e42f17f64c707d1ce3da6850f061/sources/history-expansion/research/2026-hsinchu-city-mayor-village-returns/'
CODES={6:('03','平地原住民','plains','T2'),7:('02','山地原住民','mountain','T3')}
TOWNS={'010':('東區','东区'),'020':('北區','北区'),'030':('香山區','香山区')}
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
source={}
def j(f,url=None):
 b=Path(f).read_bytes()
 if url:source[f]={'url':url,'sha256':sha256(b).hexdigest()}
 return json.loads(b)
def num(v): return int(v.replace(',',''))
def table(k,d,t='000',s='0000'):
 q=f'{k}/10018{d:02d}{t}000{s}.html'; f=q.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 p=html.fromstring(b.decode('utf-8-sig'))
 title=p.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹市 市議員選舉' in title and f'第{d}選舉區({CODES[d][1]})' in title and (t=='000' or TOWNS[t][0] in title) and ('選舉概況' if k=='ST' else '候選人得票數') in title,(f,title)
 source[f]={'url':BASE+q,'sha256':sha256(b).hexdigest(),'table':title}
 return f, [[x.text_content().strip() for x in tr.xpath('./td')] for tr in p.xpath('//tbody/tr')]
def stats(x):return dict(zip(FIELDS,map(num,x[1:5])))
def vote(x):
 r={a[1]:{'name':a[2],'gender':a[3],'votes':num(a[4]),'party':a[6]} for a in x}
 assert len(r)==len(x) and all(len(a)==7 for a in x)
 return r
def add(seq):
 c=Counter()
 for x in seq:c.update(x)
 return dict(c)
def both(rows):
 return add(r['statistics'] for r in rows),add(r['candidateVotes'] for r in rows)
def check(a,b):
 p,q,s,t=map(a.get,FIELDS)
 assert p>=q==s+t
 if b is not None:
  assert s==sum(b.values())
roster={(d['deptCode'],v['liCode']):v['liName'] for d in j('10018_deptLi.json',MAYOR+'10018_deptLi.json')['depts'] for v in d['lis']}
ref={(v['townCecId'],v['villageCecId']):v for v in j('reference-match.json',MAYOR+'reference-match.json')['rows']}
assert len(roster)==len(ref)==122
votercodes={r['voterCode']:r['voterName'] for r in j('voter.json',INFO+'tbox/voter.json')['voters']}
m=j(sys.argv[1]); stations=[]; villages=[]; checks=[]; moved=[]; combined=[]
for d,(vc,role,el,k) in CODES.items():
 assert votercodes[vc]==role
 pref=f'{vc}10018'
 sc=defaultdict(list); scopes_full=[]
 nb={(t['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for t in j(pref+'_deptLiNeighbor.json',INFO+'tbox/10018/'+pref+'_deptLiNeighbor.json')['depts'] for v in t['lis']}
 for t in j(pref+'.json',INFO+'tbox/10018/'+pref+'.json')['depts']:
  tc=t['deptCode']
  for v in t['lis']:
   key=tc,v['liCode']; li=v['liName']
   assert li==roster[key]==ref[key]['cecVillage']
   listed=[x['neighbor'] for x in v['tboxs']]
   assert nb[key][0]==li
   if nb[key][1]!=listed:
    assert nb[key][1]==[] and len(listed)==2 and any('不含' in q for q in listed) and any('異動至本所' in q for q in listed),(key,listed,nb[key])
   for x in v['tboxs']:
    r=x['ScopeLiName']; sid=x['tboxNo']; plain=html.fromstring(r).text_content() if r.startswith('<span') else r
    if plain==li: status='included'
    elif plain==li+f'（不含{role}議員）': status='excluded_original_location'
    elif plain.endswith(f'{role}議員異動至本所') and li in plain.removesuffix(f'{role}議員異動至本所').split('、'): status='included_transferred'
    else: raise ValueError((pref,key,sid,x))
    z={'townCecId':tc,'villageCecId':key[1],'village':li,'status':status,'scopeTextRaw':r,'neighborRaw':x['neighbor'],'sourceFile':pref+'.json'}
    sc[sid].append(z);scopes_full.append({**z,'station':sid})
 assert set(nb)==set(roster)
 for key,li in roster.items():
  rec=[r for r in scopes_full if (r['townCecId'],r['villageCecId'])==key]
  assert sum(r['status']!='excluded_original_location' for r in rec)==1,(el,key,rec)
  inc=[r for r in rec if r['status']=='included_transferred']
  exc=[r for r in rec if r['status']=='excluded_original_location']
  if inc or exc:
   assert len(inc)==len(exc)==1 and inc[0]['station']!=exc[0]['station']
   moved.append({'electorate':el,'village':li,'townCecId':key[0],'villageCecId':key[1],'oldStation':exc[0]['station'],'countingStation':inc[0]['station'],'oldScope':exc[0]['scopeTextRaw'],'newScope':inc[0]['scopeTextRaw']})
 cid=f'council:10018:{d:02d}'
 c0=[c for c in m['contests'] if c['contest_id']==cid and c['electorate']==el]
 assert len(c0)==1
 c=c0[0]
 f,rr=table(k,d)
 cv=vote(rr)
 def db(level,t=''):
  p=[r for r in m['rows'] if r['type']=='council' and r['county']=='新竹市' and r['district']==c['district_name'] and r['electorate']==el and r['level']==level and r['town']==t]
  assert len(p)==len(cv) and {str(r['number']) for r in p}==set(cv)
  return {str(r['number']):r for r in p}
 p=db('district')
 assert all(cv[n]['votes']==p[n]['votes'] for n in cv)
 con={n:p[n]['candidateId'] for n in p}
 agg_t=[]; st_d=[]; use=set(); st_pos=0
 for tc,(town,short) in TOWNS.items():
  sf,rs=table('ST',d,tc)
  tf,ts=table(k,d,tc)
  pt=db('town',short)
  tv=vote(ts)
  assert rs[0][0]=='總計' and all(len(r)==6 for r in rs)
  assert all(tv[n]['votes']==pt[n]['votes'] and con[n]==pt[n]['candidateId'] for n in cv)
  expected={con[n]:r['votes'] for n,r in tv.items()}
  acc=[]; g=defaultdict(list); ns=0; total=stats(rs[0])
  for a in rs[1:]:
   s=a[0]; ss=stats(a)
   assert s not in use and len(s)==4
   use.add(s); ns+=1
   records=sc[s]
   assert all(x['townCecId']==tc for x in records)
   active=sorted({(x['villageCecId'],x['village']) for x in records if x['status']!='excluded_original_location'})
   state='zero_registered_original' if ss['registered_voters']==0 else 'single_village' if len(active)==1 else 'combined_villages'
   vv=None; vf=None
   if state!='zero_registered_original':
    assert active,(d,s,'positive but no explicit scope')
    vf,qr=table(k,d,tc,s); q=vote(qr)
    assert {n:{a:b for a,b in z.items() if a!='votes'} for n,z in cv.items()}=={n:{a:b for a,b in z.items() if a!='votes'} for n,z in q.items()}
    vv={con[n]:z['votes'] for n,z in q.items()}; st_pos+=1
   else:
    assert all(x==0 for x in ss.values())
   assert not (ss['registered_voters'] and any(x['status']=='excluded_original_location' for x in records)),(el,s)
   check(ss,vv)
   row={'electionDate':'2026-11-28','office':'council','electorate':el,'countyCode':'10018','contestId':cid,'town':town,'townCecId':tc,'unit':'precinct','station':s,'scopeState':state,'villageMembers':[{'villageCecId':x,'village':y} for x,y in active],'statistics':ss,'candidateVotes':vv,'source':{'statisticsFile':sf,'statisticsRow':s,'voteFile':vf,'scopeRecords':records}}
   if vv is not None:g[tuple(active)].append(row)
   acc.append(row)
  assert ns=={'010':169,'020':126,'030':64}[tc]
  assert add(r['statistics'] for r in acc)==total
  assert add(r['candidateVotes'] for r in acc if r['candidateVotes'] is not None)==expected
  batch=[]
  for grp,r in sorted(g.items()):
   ss,vv=both(r); check(ss,vv)
   members=[{'villageCecId':i,'village':n} for i,n in grp]
   z={'electionDate':'2026-11-28','office':'council','electorate':el,'countyCode':'10018','contestId':cid,'town':town,'townCecId':tc,'unit':'village' if len(grp)==1 else 'combined_villages','villageMembers':members,'stationNumbers':[x['station'] for x in r],'statistics':ss,'candidateVotes':vv}
   if len(grp)==1:z['referenceMapId']=ref[tc,grp[0][0]]['referenceMapId']
   else:z['referenceMapId']=None;combined.append(z)
   batch.append(z)
  assert both(batch)==(total,expected)
  villages+=batch;st_d+=acc
  agg_t.append({'town':town,'statistics':total,'candidateVotes':expected,'stationCount':ns,'sourceStats':sf,'sourceVotes':tf})
 assert use=={f'{i:04d}' for i in range(1,360)}
 assert add(q['statistics'] for q in agg_t)=={a:c[a] for a in FIELDS}
 assert add(q['candidateVotes'] for q in agg_t)=={con[n]:v['votes'] for n,v in cv.items()}
 stations+=st_d;checks.append({'contestId':cid,'townChecks':agg_t,'positiveStations':st_pos,'countyVoteFile':f,'countyCandidateRaw':cv})
assert len(stations)==718 and len(moved)==10 and len(combined)==8
for dest,rs in [('station-returns',stations),('village-units',villages)]:
 Path(dest+'.json.gz').write_bytes(gzip.compress(json.dumps(rs,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
def save(f,v):Path(f).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
stat={'stationRecords':len(stations),'positiveStations':sum(x['candidateVotes'] is not None for x in stations),'zeroElectorateRows':sum(x['candidateVotes'] is None for x in stations),'explicitCandidateCells':sum(len(x['candidateVotes'] or {}) for x in stations),'statsCells':4*len(stations),'villageUnits':len(villages),'combinedUnits':len(combined),'singleUnits':len(villages)-len(combined),'movedVillagesByBallot':len(moved),'combinedRegistration':sum(z['statistics']['registered_voters'] for z in combined),'combinedValidVotes':sum(z['statistics']['valid_votes'] for z in combined)}
save('crosscheck.json',{'summary':stat,'districts':checks,'transfers':moved,'combinedUnits':combined,'scopeRule':'one active station per ballot/village; 10 moved village auxiliary neighbor lists are blank, paired explicit exclusion and transfer in voter-type station scope supplies authority','sourceReview':{'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},'zeroHandling':'original four statistics zero; candidate raw detail not retrieved where original electorate is zero; not fabricated or counted as transcription','boundaries':'reference only for single units; no split or certified polygon'})
save('source-manifest.json',source)
print(stat)
