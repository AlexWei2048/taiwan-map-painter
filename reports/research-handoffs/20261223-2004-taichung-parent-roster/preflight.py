import json,csv,collections,hashlib
from pathlib import Path
D=Path('/tmp/taichung2004')
load=lambda x:json.load(open(D/x))
def rows(f):return list(csv.reader(open(D/f,encoding='utf-8-sig')))
cbase=rows('elbase-mirror.csv');ct=rows('elctks-mirror.csv');cp=rows('elprof-mirror.csv')
nV=list(csv.DictReader(open(D/'nccu-votes.csv',encoding='utf-8-sig')));nS=list(csv.DictReader(open(D/'nccu-stats.csv',encoding='utf-8-sig')))
formal=load('formal.json'); print(formal.keys())
allrows={}; keys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']; statfields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for co,county,towns in [('10006','臺中縣',['石岡鄉','外埔鄉']),('10019','臺中市',['南區'])]:
 old='03:0'+co[-2:]; p=load(co+'-profiles-L.json');t=load(co+'-tickets-L.json'); pd=next(iter(load(co+'-profiles-D.json').values())); td=next(iter(load(co+'-tickets-D.json').values()))
 A={r[4]:(r[3],r[5].strip()) for r in cbase if ':'.join(r[:2])==old and r[4]!='0000'}; assert len(A)==len([r for r in cbase if ':'.join(r[:2])==old and r[4]!='0000'])
 AP={r[4]:(r[3],[int(r[9]),int(r[8]),int(r[6]),int(r[7])])for r in cp if ':'.join(r[:2])==old and r[4]!='0000' and r[5]=='0'}
 AT=collections.defaultdict(dict)
 for r in ct:
  if ':'.join(r[:2])==old and r[4]!='0000' and r[5]=='0':AT[r[4]][int(r[6])]=int(r[7])
 leg=load(co+'-Dec2004.json'); L={u['originalReportingCode']:u for u in leg['units']};assert len(L)==len(leg['units']); 
 for town in towns:
  pr=next(x for x in pd if x['area_name']==town);dept=pr['dept_code'];voters=[x for x in p if x.split('_')[3]==dept];assert len(voters)==1; k=voters[0];P={r['li_code']:r for r in p[k]};T=collections.defaultdict(dict)
  for r in t[k]:
   assert T[r['li_code']].get(r['cand_no'],r['ticket_num'])==r['ticket_num'];T[r['li_code']][r['cand_no']]=r['ticket_num']
  N=collections.defaultdict(dict); S={}
  for r in nV:
   if r['鄉鎮區']==county+town: N[r['里'][len(county+town):]][int(r['號次'])]=int(r['里_得票數'])
  for r in nS:
   if r['鄉鎮']==county+town:S[r['里'][len(county+town):]]=list(map(int,[r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]))
  print(co,town,len(P),len(T),len(N),len(S),len([u for u in L.values() if u['townOfficial']==town]))
  assert len(P)==len(T)==len(N)==len(S)==len([u for u in L.values() if u['townOfficial']==town])
  out=[]; total=[0]*6
  for code,pp in sorted(P.items()):
   name=pp['area_name'];v=T[code];st=[pp[x]for x in keys];l=L[code];archDept,archName=A[code];apro,ast=AP[code];
   if not (archDept==apro and ast==st and AT[code]==v):print("ARCHIVE",code,archDept,apro,ast,st,AT[code],v)
   assert ast==st and AT[code]==v
   nn='部子村' if co=='10006' and code=='0300' else name
   if not (archName==name and l['nameOfficial']==nn and l['townOfficial']==town and v==N.get(nn) and st==S.get(nn)):
    print('DIFF',code,name,archDept,archName,l['nameOfficial'],l['townOfficial'],v,N.get(name),st,S.get(name));continue
   assert sum(v.values())==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]
   if archDept!=l['originalReportingKey'].split(':')[3]:print('ARCHIVE TOWN ERROR',code,name,archDept,l['originalReportingKey'].split(':')[3])
   out.append({'code':code,'name':name,'townOfficial':town,'risTown':l['townCode'],'archiveTownCode':archDept,'archiveProfileTownCode':apro,'nccuName':nn,'officialRosterName':l['nameOfficial'],'officialRosterKey':l['originalReportingKey'],'votes':[v[1],v[2]],'stats':st,'mapId':None if nn!=name else leg.get('historicalReferenceScope',{}).get('unitCodes',{}).get(l['id'])})
   total=[a+b for a,b in zip(total,[v[1],v[2]]+st)]
  tv={r['cand_no']:r['ticket_num'] for r in td if r['dept_code']==dept};target=[tv[1],tv[2]]+[pr[x]for x in keys];print('sum',total,'expect',target,'maps',sum(1 for x in out if x['mapId']))
  assert total==target and len(out)==len(P)
  allrows[co+':'+town]={'rows':out,'total':total}
json.dump(allrows,open(D/'preflight.json','w'),ensure_ascii=False,indent=2)
