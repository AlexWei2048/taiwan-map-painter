import json,csv,collections, pathlib,re,hashlib
D=pathlib.Path('.');norm=lambda x:x.replace('臺','台').strip()
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
H=json.load(open('history-local-2006.json'))
ct=[c for c in H['contests'] if c['contest_id']=='2006-mayor:高雄市:regional:高雄市'][0]
cs=sorted([c for c in H['candidacies'] if c['contest_id']==ct['contest_id']],key=lambda x:int(x['ballot_number']))
print('contest',ct)
tmap={norm(v['area_name']):v for v in next(iter(json.load(open('2006-02-profiles-D.json')).values()))}
formalTown={u['townOfficial'].strip():u['town'] for u in json.load(open('regional-council.json'))['units']}
ST=collections.defaultdict(list);P={}
for p,page in enumerate(open('official.txt').read().split('\f'),1):
 for l in page.splitlines():
  a=l.split()
  if len(a)>3 and a[0].endswith('區') and a[2].isdigit():
   assert len(a)==16;nums=list(map(int,a[2:15]));station=nums[0];v=nums[1:6];valid,invalid,cast,issuedNot,issued,unused,reg=nums[6:]
   assert sum(v)==valid and valid+invalid==cast and issued==cast+issuedNot and reg==issued+unused
   k=(norm(a[0]),norm(a[1]));k=('鼓山區','哨船頭里') if k==('鼓山區','哨船頭') else k;assert station not in P;P[station]={'page':p,'town':k[0],'name':k[1],'station':station,'votes':v,'stats':[reg,cast,valid,invalid]};ST[k].append(station)
assert sorted(P)==list(range(1,840))
def sumrows(rows,k):return [sum(r[k][i] for r in rows)for i in range(len(rows[0][k]))]
rows={k:{'town':k[0],'name':k[1],'stationIds':ss,'votes':sumrows([P[z]for z in ss],'votes'),'stats':sumrows([P[z]for z in ss],'stats')}for k,ss in ST.items()}
n=collections.defaultdict(dict);np={};tv=collections.defaultdict(dict);dp={};dv=collections.defaultdict(dict)
for r in csv.DictReader(open('2006-高雄-votes.csv',encoding='utf-8-sig')):
 k=(norm(r['鄉鎮區'][3:]),norm(r['里'][len(r['鄉鎮區']):]));no=int(r['號次'])
 assert no not in n[k];n[k][no]=int(r['里_得票數'])
for r in csv.DictReader(open('2006-高雄-stats.csv',encoding='utf-8-sig')):
 k=(norm(r['鄉鎮'][3:]),norm(r['里'][len(r['鄉鎮']):]));a=[r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]
 assert k not in np;np[k]=[int(x)if x.isdigit()else None for x in a]
for r in csv.DictReader(open('2006-高雄市-tv.csv',encoding='utf-8-sig')):
 if not r['村里']:continue
 k=(norm(r['鄉鎮市區']),norm(r['村里']));no=int(r['號次'])
 assert no not in tv[k];tv[k][no]=int(r['得票數'])
for a in json.load(open('2006-02-profiles-L.json')).values():
 for r in a:
  t=next(v for v in tmap.values() if v['dept_code']==r['dept_code'])['area_name'];k=(norm(t),norm(r['area_name']))
  if k in dp:print('dup direct',k);continue
  dp[k]={'stats':[r[z]for z in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']],'code':r['li_code'],'townCode':r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code']}
for a in json.load(open('2006-02-tickets-L.json')).values():
 for r in a:
  t=next(v for v in tmap.values() if v['dept_code']==r['dept_code'])['area_name'];k=(norm(t),norm(r['area_name']));no=r['cand_no']
  if no in dv[k]:print('dup CEC vote',k,no);continue
  dv[k][no]=r['ticket_num']
print('original units',len(rows),'nccu votes',len(n),'stats',len(np),'TV',len(tv),'CEC',len(dp),len(dv))
good=[];holds=[]
for k,r in rows.items():
 v=dict(enumerate(r['votes'],1));st=r['stats'];issues=[]
 if n.get(k)!=v:issues.append('nccu_vote')
 if np.get(k)!=st and not(np.get(k) and np[k][:3]==st[:3] and np[k][3] is None and st[3]==0):issues.append('nccu_stats')
 if tv.get(k)!=v:issues.append('tv_vote')
 if dv.get(k)!=v:issues.append('direct_vote')
 if dp.get(k,{}).get('stats')!=st:issues.append('direct_stats')
 if issues:holds.append([k,issues,r,n.get(k),np.get(k),tv.get(k),dv.get(k),dp.get(k)])
 else:good.append({**r,**dp[k]})
print('good',len(good),'held',len(holds))
for h in holds:print('HOLD',h[:2],h[2]['votes'],h[3:])
print('city totals',sumrows(list(P.values()),'votes'),sumrows(list(P.values()),'stats'))
# Compare official parent to current formal township table by normalized names using actual official town field map.
for t in tmap:
 a=[r for r in P.values() if r['town']==t];v=sumrows(a,'votes');st=sumrows(a,'stats');vref=[r for r in H['rows'] if r['type']=='mayor'and r['county']=='高雄市' and r['level']=='town'and r['town']==formalTown[t]]
 assert vref,t
 h=[r for r in H['townProfiles']if r['office']=='mayor'and r['county']=='高雄市' and r['town']==vref[0]['town']]
 formalv={int(r['number']):r['votes']for r in vref}
 assert v==[formalv[i]for i in range(1,6)] and len(h)==1 and st==[h[0][x]for x in fields],t
 print(t,len(a),len(set(r['name']for r in a)),st)
json.dump({'good':good,'held':holds,'stations':P,'sourcePins':json.load(open('pins.json'))},open('proof.json','w'),ensure_ascii=False,separators=(',',':'))
