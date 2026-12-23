import json,csv,collections,gzip,hashlib
from pathlib import Path
D=Path('/tmp/pengchiayi04');C=Path('/tmp/tc04');P=json.load(gzip.open('/tmp/proof04.gz'));out={}
def rows(f):return list(csv.reader(open(C/f,encoding='utf-8-sig')))
base,ct,cp=map(rows,['elbase-mirror.csv','elctks-mirror.csv','elprof-mirror.csv'])
nv=list(csv.DictReader(open(C/'nccu-votes.csv',encoding='utf-8-sig')));ns=list(csv.DictReader(open(C/'nccu-stats.csv',encoding='utf-8-sig')))
for co,county,town in [('10016','澎湖縣','望安鄉'),('10016','澎湖縣','湖西鄉'),('10016','澎湖縣','白沙鄉'),('10020','嘉義市','西區')]:
 load=lambda p:json.load(open(D/(co+'-'+p+'.json')))
 p=load('profiles-L');tt=load('tickets-L');pd=next(iter(load('profiles-D').values()));td=next(iter(load('tickets-D').values()));leg=load('Dec2004')
 A0=next(x for x in pd if x['area_name']==town);k=next(k for k in p if k.split('_')[3]==A0['dept_code']);T=collections.defaultdict(dict)
 for r in tt[k]:assert T[r['li_code']].get(r['cand_no'],r['ticket_num'])==r['ticket_num'];T[r['li_code']][r['cand_no']]=r['ticket_num']
 old=P['counties'][co]['oldCode'];A={r[4]:(r[3],r[5].strip())for r in base if ''.join(r[:2])==old and r[4]!='0000'};AP={r[4]:(r[3],[int(r[9]),int(r[8]),int(r[6]),int(r[7])])for r in cp if ''.join(r[:2])==old and r[4]!='0000' and r[5]=='0'};AT=collections.defaultdict(dict)
 for r in ct:
  if ''.join(r[:2])==old and r[4]!='0000' and r[5]=='0':AT[r[4]][int(r[6])]=int(r[7])
 N=collections.defaultdict(dict);S={};tv=collections.defaultdict(list);scope=county+town
 for r in nv:
  if r['鄉鎮區']==scope:N[r['里'][len(scope):]][int(r['號次'])]=int(r['里_得票數'])
 for r in ns:
  if r['鄉鎮']==scope:S[r['里'][len(scope):]]=[int(v) if v!='--' else None for v in [r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]]
 for r in csv.DictReader(open(D/(co+'-tv.csv'),encoding='utf-8-sig')):
  if r['鄉鎮市區']==town and r['村里']:tv[r['村里']].append([int(r['號次']),int(r['得票數'])])
 L=collections.defaultdict(list)
 for u in leg['units']:
  if u['townOfficial']==town:L[u['nameOfficial']].append(u)
 good=[];held=[];keys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
 for r in p[k]:
  c=r['li_code'];n=r['area_name'];v=T[c];st=[r[x]for x in keys];nn='瓦窯村' if n=='瓦磘村' else n
  assert A[c][1]==n and AP[c][1]==st and AT[c]==v and sum(v.values())==st[2] and st[1]==st[2]+st[3]
  z={'code':c,'name':n,'nccuName':nn,'votes':[v[1],v[2]],'stats':st,'archiveTownCode':A[c][0],'profileArchiveTownCode':AP[c][0],'nccuVotes':N.get(nn),'nccuStats':S.get(nn),'tvRows':tv[n]}
  if co=='10012' and n=='葉厝村':held.append(z);continue
  roster=L[nn];assert len(roster)==1,(co,n)
  assert N[nn]==v and (S.get(nn)==st or all((a==b) or (i==3 and a is None and b==0) for i,(a,b) in enumerate(zip(S.get(nn),st))))
  z['decRosterId']=roster[0]['id'];z['mapId']=leg.get('historicalReferenceScope',{}).get('unitCodes',{}).get(roster[0]['id']);good.append(z)
 total=[sum(x['votes'][i]for x in good+held)for i in range(2)]+[sum(x['stats'][i]for x in good+held)for i in range(4)];tv0={r['cand_no']:r['ticket_num']for r in td if r['dept_code']==A0['dept_code']};target=[tv0[1],tv0[2]]+[A0[x]for x in keys];assert total==target
 out[co+':'+town]={'town':town,'good':good,'held':held,'parent':target};print(co,town,len(good),len(held),sum(x['mapId'] is not None for x in good),target)
 print('TV exact',sum(dict(x['tvRows'])==dict(enumerate(x['votes'],1))for x in good),'of',len(good))
json.dump(out,open(D/'next-proof.json','w'),ensure_ascii=False,indent=2)
