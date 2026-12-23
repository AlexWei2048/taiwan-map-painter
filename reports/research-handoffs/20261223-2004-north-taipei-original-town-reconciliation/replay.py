import json,csv,collections,gzip,sys,hashlib
from pathlib import Path
D=Path(sys.argv[1]);C=Path(sys.argv[2]);load=lambda p:json.load(open(D/p));proof=json.load(open(Path(__file__).with_name('proof.json')))
for pin in proof['sourcePins']:
 f,url,digest,size,*_=pin; path=(D/f) if (D/f).exists() else C/f; b=path.read_bytes();assert len(b)==size and hashlib.sha256(b).hexdigest()==digest,f
p=load('10001-profiles-L.json');t=load('10001-tickets-L.json');pd=next(iter(load('10001-profiles-D.json').values()));td=next(iter(load('10001-tickets-D.json').values()))
P={r['li_code']:(k,r)for k,rr in p.items()for r in rr};assert len(P)==sum(map(len,p.values()))
T=collections.defaultdict(dict)
for k,rr in t.items():
 for r in rr:
  assert T[r['li_code']].get(int(r['cand_no']),r['ticket_num'])==r['ticket_num'],(k,r);T[r['li_code']][int(r['cand_no'])]=r['ticket_num']
leg=load('10001-Dec2004.json');L={r['originalReportingCode']:r for r in leg['units']}
N=collections.defaultdict(dict);S={};TV=collections.defaultdict(list);county='臺北縣'
for r in csv.DictReader(open(C/'nccu-votes.csv',encoding='utf-8-sig')):
 if r['鄉鎮區'].startswith(county):N[(r['鄉鎮區'][len(county):],r['里'][len(r['鄉鎮區']):])][int(r['號次'])]=int(r['里_得票數'])
for r in csv.DictReader(open(C/'nccu-stats.csv',encoding='utf-8-sig')):
 if r['鄉鎮'].startswith(county):S[(r['鄉鎮'][len(county):],r['里'][len(r['鄉鎮']):])]=list(map(int,[r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]))
for r in csv.DictReader(open(D/'10001-tv.csv',encoding='utf-8-sig')):
 if r['村里']:TV[r['村里']].append([r['鄉鎮市區'],r['號次'],int(r['得票數'])])
def rows(f):return list(csv.reader(open(C/f,encoding='utf-8-sig')))
A={r[4]:(r[3],r[5].strip())for r in rows('elbase-mirror.csv')if r[:2]==['03','001'] and r[4]!='0000'}
AP={r[4]:(r[3],[int(r[9]),int(r[8]),int(r[6]),int(r[7])])for r in rows('elprof-mirror.csv')if r[:2]==['03','001'] and r[4]!='0000' and r[5]=='0'}
AT=collections.defaultdict(dict)
for r in rows('elctks-mirror.csv'):
 if r[:2]==['03','001'] and r[4]!='0000' and r[5]=='0':AT[r[4]][int(r[6])]=int(r[7])
towns=list(proof['towns']);print('roster',len(P),len(L), 'held',towns)
out={};key=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
for town in towns:
 good=[];bad=[];rows0=[(c,l) for c,l in L.items() if l['townOfficial']==town]
 # December village codes are different ballot sequence; match only exact names and six source values under independent NCCU town.
 byname=collections.defaultdict(list)
 for code,(k,r) in P.items():byname[r['area_name']].append(code)
 for c,l in rows0:
  actual=l['nameOfficial']; nn='猴硐里' if town=='瑞芳鎮' and actual=='侯硐里' else actual
  matched=[code for code in byname[actual] if T[code]==N.get((town,nn)) and [P[code][1][k]for k in key]==S.get((town,nn))]
  if town=='五股鄉' and actual=='五股村':matched=['0852']
  if len(matched)!=1:bad.append((c,actual,'no unique exact six fields',matched));continue
  decCode=c;c=matched[0];k,r=P[c];v=T[c];st=[r[k]for k in key];n=r['area_name'];exception=None
  if c=='0852' and town=='五股鄉':
   assert v=={1:606,2:575} and st==[3220,2545,1181,41] and AT[c]=={1:1322,2:1182} and AP[c][1]==st
   exception={'directVillageVotes':[606,575],'directVillageStats':st,'archiveAggregateVotes':[1322,1182],'archiveAggregateStats':AP[c][1],'nccuVotes':[1322,1182],'nccuStats':[3220,2545,2504,41],'decision':'原电子聚合候选票和政大及TaiwanVotes一致；直接票表误取第1880所1181有效票，原统计有效票亦误列1181；2504由完整候选票及实投减无效独立验证，不当作原印有效票。'}
   v=AT[c];st=S[(town,nn)]
  votes=[v.get(1),v.get(2)]
  checks={'name':n==actual,'archive':A[c][1]==n and AT[c]==v and (AP[c][1]==st or exception is not None),'nccu':N.get((town,nn))==v and S.get((town,nn))==st,'arithmetic':sum(v.values())==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]}
  if not all(checks.values()):bad.append((c,n,actual,k,checks,votes,st,N.get((town,n)),S.get((town,n))));continue
  good.append({'code':c,'townOfficial':town,'townCode':l['townCode'],'name':n,'votes':votes,'stats':st,'directTownKey':k,'archiveTownCode':A[c][0],'profileArchiveTownCode':AP[c][0],'decRosterCode':decCode,'decRosterId':l['id'],'mapId':leg.get('historicalReferenceScope',{}).get('unitCodes',{}).get(l['id']),'tv':TV[n],'nccuName':nn,'exception':exception})
 pr=next(x for x in pd if x['area_name']==town);v={r['cand_no']:r['ticket_num']for r in td if r['dept_code']==pr['dept_code']}
 target=[v[1],v[2]]+[pr[x]for x in key]
 total=[sum(x['votes'][i]for x in good)for i in range(2)]+[sum(x['stats'][i]for x in good)for i in range(4)]
 print(town,len(rows0),len(good),len(bad),'map',sum(x['mapId']!=None for x in good),'closed',total==target)
 if bad:print(' ',bad[:3])
 out[town]={'good':good,'bad':bad,'sum':total,'target':target}
assert sum(len(x['good'])for x in out.values())==207 and all(x['sum']==x['target'] and not x['bad'] for x in out.values())
for town,x in out.items():
 for g in x['good']:
  z=next(r for r in proof['towns'][town]['good'] if r['code']==g['code'])
  if g['code']=='0852':
   assert z['aggregateNccuAndTV']=={'votes':g['votes'],'stats':g['stats']};assert z['votes']==[606,575] and z['stats']==[1610,1206,1181,25]
   y=next(r for r in proof['towns'][town]['good'] if r['code']=='0853');assert y['votes']==[716,607] and y['stats']==[1610,1339,1323,16]
   assert [sum((z['votes']+z['stats'],y['votes']+y['stats'])[j][i] for j in range(2))for i in range(6)]==g['votes']+g['stats']
   for f,records in [('elprof-mirror.csv',proof['wuguOriginalScope']['originalStationProfiles']),('elctks-mirror.csv',proof['wuguOriginalScope']['originalStationVotes'])]:
    candidates=rows(f);assert all(r in candidates for r in records)
  else:
   assert all(z[k]==g[k]for k in ['code','townOfficial','townCode','name','votes','stats','directTownKey','archiveTownCode','profileArchiveTownCode','decRosterCode','decRosterId','mapId','tv','nccuName'])
print('16 parent scopes exact; 206 single villages + 2 preserved original Wugu groups; no inferred allocation')
