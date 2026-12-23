import csv,json,collections as C
n=lambda s:s.replace('臺','台').strip()
v=C.defaultdict(dict);ss={};dups=[]
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮區']),n(r['里']);j=int(r['號次']);a=r['里_得票數']
 if not a or not k[2]:continue
 if j in v[k]:dups.append((k,j,v[k][j],a))
 v[k][j]=int(a)
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮']),n(r['里']);stats=[r[x]for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if all(x.isdigit()for x in stats):ss[k]=list(map(int,stats))
assert not dups
q=json.load(open('verified-archive.json'));diff=[];mv=ms=0
for c,x in q.items():
 for j,r in x['rows'].items():
  c0=n(x['countyOfficial']);t=c0+n(r['townOfficial']);key=(c0,t,t+n(r['name']))
  vv=v.get(key);s=ss.get(key)
  if vv=={1:r['votes'][0],2:r['votes'][1]}:mv+=1
  elif vv is not None:diff.append([c,j,key,r['votes'],vv,'votes'])
  else:diff.append([c,j,key,'missing','votes'])
  if s==r['stats']:ms+=1
  elif s is not None:diff.append([c,j,key,r['stats'],s,'stats'])
  else:diff.append([c,j,key,'missing','stats'])
json.dump({'matchedVoteUnits':mv,'matchedStatsUnits':ms,'differences':diff,'duplicateNCCUKeys':dups},open('nccu-check.json','w'),ensure_ascii=False,separators=(',',':'))
bad=C.defaultdict(set)
for c,uid,*rest in diff:bad[c].add(q[c]['rows'][uid]['townOfficial'])
for c,x in q.items():
 orig=x['acceptedUnits'];r={uid:r for uid,r in x['rows'].items()if r['townOfficial']not in bad[c]}
 x['nccuHeldTowns']=sorted(bad[c]);x['nccuRejectedUnits']=orig-len(r);x['rows']=r;x['acceptedUnits']=len(r);x['acceptedTownCount']=len({v['townOfficial']for v in r.values()})
print('all source agreement strict towns',sum(x['acceptedUnits']for x in q.values()))
json.dump(q,open('verified-three-source-towns.json','w'),ensure_ascii=False,separators=(',',':'))
