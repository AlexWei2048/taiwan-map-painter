import json,csv,collections,gzip,hashlib
from pathlib import Path
D=Path('/tmp/next2004');P=json.load(gzip.open('/tmp/batch1312/reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz'));out={}
def rows(f):return list(csv.reader(open(D/f,encoding='utf-8-sig')))
base,ct,cp=map(rows,['elbase-mirror.csv','elctks-mirror.csv','elprof-mirror.csv'])
nv=list(csv.DictReader(open(D/'nccu-votes.csv',encoding='utf-8-sig')));ns=list(csv.DictReader(open(D/'nccu-stats.csv',encoding='utf-8-sig')))
for co,county,town in [('10008','南投縣','竹山鎮'),('10008','南投縣','水里鄉'),('10011','台南縣','新營市'),('10014','台東縣','金峰鄉'),('10014','台東縣','達仁鄉')]:
 load=lambda p:json.load(open(D/(co+'-'+p+'.json')))
 p=load('profiles-L');tt=load('tickets-L');pd=next(iter(load('profiles-D').values()));td=next(iter(load('tickets-D').values()));leg=load('Dec2004')
 A0=next(x for x in pd if x['area_name']==town);k=next(k for k in p if k.split('_')[3]==A0['dept_code']);T=collections.defaultdict(dict)
 for r in tt[k]:assert T[r['li_code']].get(r['cand_no'],r['ticket_num'])==r['ticket_num'];T[r['li_code']][r['cand_no']]=r['ticket_num']
 old=P['counties'][co]['oldCode'];A={r[4]:(r[3],r[5].strip())for r in base if ''.join(r[:2])==old and r[4]!='0000'};AP={r[4]:(r[3],[int(r[9]),int(r[8]),int(r[6]),int(r[7])])for r in cp if ''.join(r[:2])==old and r[4]!='0000' and r[5]=='0'};AT=collections.defaultdict(dict)
 for r in ct:
  if ''.join(r[:2])==old and r[4]!='0000' and r[5]=='0':AT[r[4]][int(r[6])]=int(r[7])
 N=collections.defaultdict(dict);S={};tv=collections.defaultdict(list);scope=county+town
 for r in nv:
  if r['鄉鎮區'].replace('臺','台')==scope.replace('臺','台'):N[r['里'][len(scope):]][int(r['號次'])]=int(r['里_得票數'])
 for r in ns:
  if r['鄉鎮'].replace('臺','台')==scope.replace('臺','台'):S[r['里'][len(scope):]]=[int(v) if v!='--' else None for v in [r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]]
 for r in csv.DictReader(open(D/(co+'-tv.csv'),encoding='utf-8-sig')):
  if r['鄉鎮市區']==town and r['村里']:tv[r['村里']].append([int(r['號次']),int(r['得票數'])])
 L=collections.defaultdict(list)
 for u in leg['units']:
  if u['townOfficial']==town:L[u['nameOfficial']].append(u)
 good=[];held=[];keys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
 for r in p[k]:
  c=r['li_code'];n=r['area_name'];v=T[c];st=[r[x]for x in keys]
  if A[c][1]!=n or AP[c][1]!=st or AT[c]!=v:print('original mismatch',co,town,c,n,A[c],AP[c],AT[c]);continue
  assert sum(v.values())==st[2] and st[1]==st[2]+st[3]
  def statok(q):return q is not None and all(a==b or (i==3 and a is None and b==0)for i,(a,b) in enumerate(zip(q,st)))
  matches=[nn for nn,x in N.items() if x==v and statok(S.get(nn))]
  z={'code':c,'name':n,'nccuName':n,'votes':[v[1],v[2]],'stats':st,'archiveTownCode':A[c][0],'profileArchiveTownCode':AP[c][0],'nccuVotes':N.get(n),'nccuStats':S.get(n),'tvRows':tv[n]}
  alias={('10008','0116'):('回窯里','回窯里'),('10011','0024'):('舊部里','舊埔里')}.get((co,c))
  nn,ln=alias or (n,n)
  if alias:assert matches==[nn] and len(L[ln])==1 and dict(tv[n])==v
  if not (N.get(nn)==v and statok(S.get(nn))):print('NCCU diff',co,town,c,n,v,st,'candidate',matches);held.append(z);continue
  if len(L[ln])!=1 or dict(tv[n])!=v:print('roster or TV diff',co,town,c,n,len(L[ln]),tv[n],v);held.append(z);continue
  z.update(nccuName=nn,nccuVotes=N[nn],nccuStats=S[nn],decRosterId=L[ln][0]['id'],decRosterName=ln,mapId=None if alias else leg.get('historicalReferenceScope',{}).get('unitCodes',{}).get(L[ln][0]['id']));good.append(z)
 total=[sum(x['votes'][i]for x in good+held)for i in range(2)]+[sum(x['stats'][i]for x in good+held)for i in range(4)]
 tv0={r['cand_no']:r['ticket_num']for r in td if r['dept_code']==A0['dept_code']};target=[tv0[1],tv0[2]]+[A0[x]for x in keys]
 print(co,town,'good',len(good),'held',len(held),'potential maps',sum(x['mapId'] is not None for x in good),'parent',total==target,target)
 out[co+':'+town]={'town':town,'good':good,'held':held,'parent':target}
json.dump(out,open(D/'diagnostic.json','w'),ensure_ascii=False,indent=2)
