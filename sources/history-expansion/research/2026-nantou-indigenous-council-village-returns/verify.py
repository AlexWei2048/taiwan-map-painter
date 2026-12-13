"""Research-only 2026 Nantou County council districts 6–8 vote and scope reconciliation."""
from pathlib import Path
from hashlib import sha256
from collections import defaultdict,Counter
from lxml import html
from queries import D,B,path
import re
import gzip,json,sys
BASE='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
MAYOR='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/cccfacba664febb4a8c77babc0bed8b893de60bf/sources/history-expansion/research/2026-nantou-magistrate-village-returns/'
CODES={d:(vc,role,el,k) for d,(k,vc,el,role) in B.items()}
TOWNS={'010':('南投市','南投市'),'020':('埔里鎮','埔里镇'),'030':('草屯鎮','草屯镇'),'040':('竹山鎮','竹山镇'),'050':('集集鎮','集集镇'),'060':('名間鄉','名间乡'),'070':('鹿谷鄉','鹿谷乡'),'080':('中寮鄉','中寮乡'),'090':('魚池鄉','鱼池乡'),'100':('國姓鄉','国姓乡'),'110':('水里鄉','水里乡'),'120':('信義鄉','信义乡'),'130':('仁愛鄉','仁爱乡')}
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
source={}
def j(f,url=None):
 b=Path(f).read_bytes()
 if url:source[f]={'url':url,'sha256':sha256(b).hexdigest()}
 return json.loads(b)
def num(v): return int(v.replace(',',''))
def table(k,d,t='000',s='0000'):
 q=f'{k}/10008{d:02d}{t}000{s}.html'; f=q.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 p=html.fromstring(b.decode('utf-8-sig'))
 title=p.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '南投縣 縣議員選舉' in title and f'第{d}選舉區({CODES[d][1]})' in title and (t=='000' or TOWNS[t][0] in title) and ('選舉概況' if k=='ST' else '候選人得票數') in title,(f,title)
 source[f]={'url':BASE+q,'sha256':sha256(b).hexdigest(),'table':title}
 return f, [[x.text_content().strip() for x in tr.xpath('./td')] for tr in p.xpath('//tbody/tr')]
def stats(x):return dict(zip(FIELDS,map(num,x[1:5])))
def vote(x):
 r={a[1]:{'name':a[2],'mark':a[0],'gender':a[3],'votes':num(a[4]),'party':a[6]} for a in x}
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
roster={(d['deptCode'],v['liCode']):v['liName'] for d in j('10008_deptLi.json',MAYOR+'scope-originals.tgz#10008_deptLi.json')['depts'] for v in d['lis']}
ref={(v['townCecId'],v['villageCecId']):v for v in j('reference-match.json',MAYOR+'reference-match.json')['rows']}
assert len(roster)==len(ref)==263
votercodes={r['voterCode']:r['voterName'] for r in j('voter.json',INFO+'tbox/voter.json')['voters']}
def scope(vc,role):
 pref=vc+'10008'; u=INFO+'tbox/10008/'
 refs=j(pref+'_deptLiNeighbor.json',u+pref+'_deptLiNeighbor.json')
 n={(t['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for t in refs['depts'] for v in t['lis']}
 assert set(n)<=set(roster)
 bys=defaultdict(list); byv=defaultdict(list)
 for t in j(pref+'.json',u+pref+'.json')['depts']:
  tc=t['deptCode']
  for v in t['lis']:
   key=tc,v['liCode']; name=v['liName']
   assert roster[key]==ref[key]['cecVillage']==n[key][0]==name
   raw=[x['neighbor'] for x in v['tboxs']]
   if raw!=n[key][1]:
    assert n[key][1]==[] and any('不含' in q for q in raw) and any('異動至本所' in q for q in raw),(key,raw)
   for s in v['tboxs']:
    a=s['ScopeLiName']; p=html.fromstring(a).text_content() if a.startswith('<') else a
    if p==name: status='included'
    elif re.fullmatch(re.escape(name)+r'(?:[\d,\-]+鄰)?'+re.escape('（不含'+role+'議員）'),p):status='excluded_original_location'
    elif p.endswith(role+'議員異動至本所') and name in p.removesuffix(role+'議員異動至本所').split('、'):status='included_transferred'
    else:raise ValueError((tc,name,s))
    z={'townCecId':tc,'villageCecId':key[1],'village':name,'status':status,'scopeTextRaw':a,'neighborRaw':s['neighbor'],'sourceFile':pref+'.json','station':s['tboxNo']}
    bys[s['tboxNo']].append(z);byv[key].append(z)
 assert set(byv)==set(n)
 moves=[]
 for key,rows in byv.items():
  i=[x for x in rows if x['status']=='included_transferred'];o=[x for x in rows if x['status']=='excluded_original_location']
  if i or o:
   assert len(i)==len(o)==1 and i[0]['station']!=o[0]['station']
   moves.append({'from':o[0],'to':i[0]})
 return bys,moves
sb={vc:scope(vc,role) for _,(vc,role,_,_) in CODES.items()}
m=j(sys.argv[1]); result=[]; metric=[]; village=[]; un=[]; transfers=[]; used={'plains':set(),'mountain':set()}; diffs=[]
scope_general={v['tboxNo']:t['deptCode'] for t in j('0110008.json')['depts'] for l in t['lis'] for v in l['tboxs']}
assert len(scope_general)==496
legal=j('legal-evidence.json')
for d,(vc,role,el,k) in CODES.items():
 assert votercodes[vc]==role
 scopes,moves=sb[vc]
 moves=[x for x in moves if x['to']['townCecId'] in D[d]]
 cid=f'council:10008:{d:02d}'
 c,=[c for c in m['contests'] if c['contest_id']==cid and c['electorate']==el]
 ld=legal['districts'][str(d)]
 assert ld['townCecIds']==D[d] and c['scope_names']==[ld['projectScope']] and c['seats']==1 and c['reserved_seats']==0
 f,rr=table(k,d);cv=vote(rr)
 def lookup(level,t=''):
  r=[z for z in m['rows'] if z['type']=='council' and z['county']=='南投县' and z['district']==c['district_name'] and z['electorate']==el and z['level']==level and z['town']==t]
  assert len(r)==len(cv)
  return {str(z['number']):z for z in r}
 upper=lookup('district')
 assert {n:(r['votes'],r['elected']) for n,r in upper.items()}=={n:(r['votes'],bool(r['mark'])) for n,r in cv.items()}
 cert=ld['certifiedWinner']
 wr,=[r for r in cv.values() if r['mark']]
 assert wr['name'].startswith(cert['name']) and wr['votes']==cert['votes'] and wr['gender']==cert['gender'] and wr['party'].replace('無黨籍及未經政黨推薦','無')==cert['party'],(d,wr,cert)
 ident={n:x['candidateId'] for n,x in upper.items()}
 all_t=[]; drows=[]; checks=[]
 for tc in D[d]:
  town,short=TOWNS[tc]
  sf,rs=table('ST',d,tc);tf,ts=table(k,d,tc)
  assert rs[0][0]=='總計' and all(len(x)==6 for x in rs)
  tv=vote(ts);pt=lookup('town',short)
  assert {n:(x['votes'],x['candidateId']) for n,x in pt.items()}=={n:(x['votes'],ident[n]) for n,x in tv.items()}
  expected={ident[n]:x['votes'] for n,x in tv.items()}
  def names(a):return {n:(x['name'],x['gender'],x['party']) for n,x in a.items()}
  assert names(cv)==names(tv)
  sta=[];gs=defaultdict(list);labels=set();unTown=[]
  for a in rs[1:]:
   sid=a[0]; ss=stats(a)
   assert sid not in used[el] and scope_general[sid]==tc
   used[el].add(sid);labels.add(sid)
   z=scopes.get(sid,[])
   assert all(x['townCecId']==tc for x in z),(d,tc,sid,z)
   keys=tuple(sorted({(x['villageCecId'],x['village']) for x in z if x['status']!='excluded_original_location'}))
   members=[{'villageCecId':x,'village':y} for x,y in keys]
   vv=vf=None
   if not ss['registered_voters']:
    assert not any(ss.values())
    state='zero_registered_original'
   else:
    assert not any(x['status']=='excluded_original_location' for x in z)
    vf,qr=table(k,d,tc,sid);q=vote(qr)
    assert names(q)==names(cv)
    vv={ident[n]:x['votes'] for n,x in q.items()}
    state=('scope_unresolved' if not keys else 'single_village' if len(keys)==1 else 'combined_villages')
   check(ss,vv)
   row={'electionDate':'2026-11-28','office':'council','electorate':el,'countyCode':'10008','contestId':cid,'town':town,'townCecId':tc,'unit':'precinct','station':sid,'scopeState':state,'villageMembers':members,'statistics':ss,'candidateVotes':vv,'source':{'statisticsFile':sf,'statisticsRow':sid,'voteFile':vf,'scopeRecords':z}}
   sta.append(row)
   if vv is not None:
    if keys:gs[keys].append(row)
    else:unTown.append(row);un.append(row)
  assert labels=={s for s,t in scope_general.items() if t==tc}
  assert add(x['statistics'] for x in sta)==stats(rs[0]) and add(x['candidateVotes'] for x in sta if x['candidateVotes'] is not None)==expected
  batch=[]
  shared=Counter(k for group in gs for k in group)
  for keys,gr in sorted(gs.items()):
   single=len(keys)==1
   flags=(['unmapped_positive_station_same_town'] if unTown else [])+(['member_in_other_statistical_units'] if any(shared[k]>1 for k in keys) else [])
   s,v=both(gr);check(s,v)
   z={a:gr[0][a] for a in ('electionDate','office','electorate','countyCode','contestId','town','townCecId')}
   batch.append({**z,'unit':'village' if single else 'combined_villages','coverage':'partial' if flags else 'reviewed_original_unit','flags':flags,'villageMembers':gr[0]['villageMembers'],'stationNumbers':[x['station'] for x in gr],'statistics':s,'candidateVotes':v,'referenceMapId':ref[tc,keys[0][0]]['referenceMapId'] if single else None})
  pos=[x for x in sta if x['candidateVotes'] is not None]
  assert both(batch+unTown)==both(pos)
  village+=batch; drows+=sta; all_t.append(stats(rs[0]))
  checks.append({'town':town,'townCecId':tc,'statistics':stats(rs[0]),'candidateVotes':expected,'statsPage':sf,'votesPage':tf,'stationRecords':len(sta),'scopeUnresolvedPositive':len(unTown)})
 totals=add(all_t)
 assert add(x['candidateVotes'] for x in drows if x['candidateVotes'] is not None)=={ident[n]:x['votes'] for n,x in cv.items()}
 for a,v in totals.items():
  if v!=c[a]:diffs.append({'contestId':cid,'field':a,'officialSum':v,'main':c[a]})
 by={x['station']:x for x in drows}
 for x in moves:
  assert not by[x['from']['station']]['statistics']['registered_voters']
  assert any(z['status']=='included_transferred' and z['village']==x['to']['village'] for z in by[x['to']['station']]['source']['scopeRecords'])
  transfers.append({'contestId':cid,**x})
 result+=drows;metric.append({'contestId':cid,'statistics':totals,'candidateRaw':cv,'candidatePage':f,'checks':checks})
assert all(a==set(scope_general) for a in used.values()) and len(result)==992 and len(un)==16 and len(transfers)==63
assert sum(x['candidateVotes'] is not None for x in result)==485
def dump(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
for f,rows in [('station-returns',result),('village-units',village),('unresolved-scope',un)]:
 Path(f+'.json.gz').write_bytes(gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'stationBallotRecords':len(result),'positiveStationBallotRecords':sum(x['candidateVotes'] is not None for x in result),'zeroElectorateRows':sum(x['candidateVotes'] is None for x in result),'candidateVoteCells':sum(len(x['candidateVotes'] or {}) for x in result),'fourStatisticsCells':4*len(result),'unknownPositiveStations':len(un),'unknownValidVotes':sum(x['statistics']['valid_votes'] for x in un),'individualUnits':sum(x['unit']=='village' for x in village),'groupedUnits':sum(x['unit']=='combined_villages' for x in village),'partialIndividualUnits':sum(x['unit']=='village' and x['coverage']=='partial' for x in village),'groupedValidVotes':sum(x['statistics']['valid_votes'] for x in village if x['unit']=='combined_villages'),'pairedTransfers':len(transfers),'parentDifferences':len(diffs)}
dump('crosscheck.json',{'metrics':metrics,'districts':metric,'parentDifferences':diffs,'transfers':transfers,'zeroPolicy':'original zero electorate and four zero values; candidate pages not downloaded for zero electorate; null, not fabricated votes','otherPrimarySources':{'nccu':'unchecked','taiwanvotes':'unchecked'},'unresolvedPolicy':'no scope evidence from dedicated voting-day file; do not use general precinct list or assign votes to a reference map'})
dump('source-manifest.json',source)
print(metrics)
