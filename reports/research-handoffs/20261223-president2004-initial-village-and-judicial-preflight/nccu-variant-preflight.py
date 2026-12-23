import csv,json,collections as C
n=lambda s:s.replace('臺','台').strip()
v=C.defaultdict(dict);s={}
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮區']),n(r['里']);a=r['里_得票數']
 if a and k[2]:v[k][int(r['號次'])]=int(a)
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮']),n(r['里']);a=[r[x]for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if all(x.isdigit()for x in a):s[k]=list(map(int,a))
# Any alternate label must agree on all 6 independent values and appear once in its original town.
by=C.defaultdict(list)
for k,a in v.items():
 if set(a)=={1,2} and k in s:by[(k[:2],tuple([a[1],a[2],*s[k]]))].append(k[2])
q=json.load(open('verified-archive.json'));bad=json.load(open('nccu-check.json'))['differences'];items={};variants=[]
for co,x in q.items():
 for j,r in x['rows'].items():
  c=n(x['countyOfficial']);t=c+n(r['townOfficial']);items[co,j]=(c,t,r)
badids={(d[0],d[1]) for d in bad};matched=0;held=[]
for co,j in sorted(badids):
 c,t,r=items[co,j];key=(c,t,t+n(r['name']));matches=by.get((key[:2],tuple(r['votes']+r['stats'])),[])
 direct=(v.get(key)=={1:r['votes'][0],2:r['votes'][1]} and s.get(key)==r['stats'])
 if len(matches)==1 and matches[0]!=key[2]:
  variants.append([co,j,r['townOfficial'],r['name'],matches[0][len(t):],r['votes'],r['stats']]);matched+=1
 else:held.append([co,j,r['townOfficial'],r['name'],matches])
print('unique exact all-six alternate labels',matched,'still held',len(held));print(*[x[:5] for x in variants],sep='\n')
json.dump({'candidates':variants,'held':held},open('nccu-variant-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
