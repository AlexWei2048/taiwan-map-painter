import json,csv,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台')
D=json.load(open('label-diagnostic-proof.json'));X=json.load(open('closed-cycles.json'));root=Path('../mayor');output={}
for y,lev in [('1997',13),('2001',14)]:
 V=C.defaultdict(dict);S={};dup=set()
 for r in csv.DictReader(open(root/f'{lev}-votes.csv',encoding='utf-8-sig')):
  c,t,name=r['地區'],r['鄉鎮區'],r['里'];num=str(int(r['號次']));v=r['里_得票數']
  if not t.startswith(c) or not name.startswith(t) or not v.isdigit():continue
  k=(norm(c),norm(t[len(c):]),name[len(t):])
  if num in V[k]:dup.add(k)
  V[k][num]=int(v)
 for r in csv.DictReader(open(root/f'{lev}-stats.csv',encoding='utf-8-sig')):
  c,t,name=r['地區別'],r['鄉鎮'],r['里'];raw=[r['里_'+f]for f in ('選舉人數','投票數','有效票數','無效票數')]
  if not t.startswith(c) or not name.startswith(t):continue
  k=(norm(c),norm(t[len(c):]),name[len(t):]);basis='printed'
  if raw[3]=='--' and all(x.isdigit()for x in raw[:3]) and raw[1]==raw[2]:raw[3]='0';basis='derived_from_printed_cast_minus_valid'
  if not all(x.isdigit()for x in raw):continue
  if k in S:dup.add(k)
  S[k]=([int(x)for x in raw],basis)
 for key,r in X.items():
  if not key.startswith(y+'-'):continue
  townlist=[a for a in r['closedAdjudicationCandidates']for a in a]
  if not townlist:continue
  file=root/(key+'-tv.csv');tv=C.defaultdict(dict);tvdup=set()
  for a in csv.DictReader(open(file,encoding='utf-8-sig')):
   k=(norm(a['鄉鎮市區']),norm(a['村里']));num=str(int(a['號次']))
   if num in tv[k]:tvdup.add(k)
   tv[k][num]=int(a['得票數'].replace(',',''))
  accepted=[];held=[]
  for t in townlist:
   p=D[key][t];ks=sorted(k for k in V.keys()|S.keys()if k[:2]==(r['county'],t))
   if not ks or any(k in dup or k not in V or k not in S or set(V[k])!=set(p['originalVotes']) or sum(V[k].values())!=S[k][0][2] or S[k][0][2]+S[k][0][3]!=S[k][0][1] or S[k][0][1]>S[k][0][0] for k in ks):held.append([t,'row']);continue
   st=[sum(S[k][0][i]for k in ks)for i in range(4)];vv={n:sum(V[k][n]for k in ks)for n in p['originalVotes']}
   if st!=p['originalStats'] or vv!=p['originalVotes']:held.append([t,'NCCU direct parents']);continue
   if any((t,norm(k[2])) in tvdup or tv.get((t,norm(k[2])))!=V[k] for k in ks):held.append([t,'TV']);continue
   accepted.extend(dict(town=t,nameOfficial=k[2],stats=S[k][0],invalidVotesBasis=S[k][1],votes=V[k],townCode='source:'+p['officialHistoricalTownCode'])for k in ks)
  output[key]={'units':accepted,'held':held,'towns':townlist}
  print(key,len(accepted),len(townlist)-len(held),'/',len(townlist),held)
Path('adjudicated-village-screen.json').write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')))
print('TOTAL',sum(len(x['units'])for x in output.values()),sum(sum(len(u['votes'])for u in x['units'])for x in output.values()))
