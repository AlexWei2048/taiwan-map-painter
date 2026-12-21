#!/usr/bin/env python3
"""Replay official village-grain 2020 regional legislative rows for Miaoli and Nantou.
Use fixed archive members extracted in current directory. Output proof only."""
import csv,json,sys,collections,hashlib
from pathlib import Path
root=Path(sys.argv[1])
read=lambda p:json.loads((root/p).read_text())
parent=read('assets/history-legislative-2020.json')
report=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
map_towns={x['id']:x['name'] for x in read('assets/map-base.json')['towns']}
policies={
'005':('苗栗县',{'01':('竹南镇','造桥乡','后龙镇','西湖乡','通霄镇','铜锣乡','苑里镇','三义乡'),'02':('头份市','三湾乡','南庄乡','苗栗市','头屋乡','狮潭乡','公馆乡','大湖乡','泰安乡','卓兰镇')}),
'008':('南投县',{'01':('草屯镇','国姓乡','埔里镇','仁爱乡','中寮乡','鱼池乡'),'02':('南投市','名间乡','集集镇','竹山镇','鹿谷乡','水里乡','信义乡')})}
files=['elbase','elcand','elctks','elprof']
archive={n:list(csv.reader(Path(n+'.csv').open(encoding='utf-8-sig'))) for n in files}
out={}
for cid,(county,ranges) in policies.items():
 def scope(src): return [r for r in archive[src] if r[0:2]==['10',cid] and r[2] in ranges]
 nm={tuple(r[:5]):r[5] for r in scope('elbase')}
 stat={tuple(r[:6]):[int(r[i]) for i in (9,8,6,7)] for r in scope('elprof')}
 cand=collections.defaultdict(dict)
 for r in scope('elctks'):
  key=tuple(r[:6]);assert r[6] not in cand[key];cand[key][r[6]]=int(r[7])
 assert set(stat)==set(cand)
 grp=lambda l:[sum(z) for z in zip(*l)]
 def row(k):return list(cand[k][n] for n in sorted(cand[k],key=int))+stat[k]
 def checks(k):
  v=row(k);assert v[-1]+v[-2]==v[-3] and v[-3]<=v[-4] and sum(v[:-4])==v[-2]
 strict=[]; identity=[]
 geo=read(f'assets/village-history/2019-11-21/10{cid}.json')
 gindex=collections.defaultdict(list)
 for f in geo:
  if f.get('d') and f.get('nameOfficial'):gindex[f['townId'],f['nameOfficial']].append(f['id'])
 for k in stat:
  checks(k)
  if k[3]!='000' and k[4]!='0000' and k[5]=='0000':
   assert k[:5] in nm, k
   sub=[j for j in stat if j[:5]==k[:5] and j[5]!='0000']; assert sub and grp([row(j) for j in sub])==row(k)
   code='10'+cid+k[3]; town=map_towns[code];d0=k[2]
   assert town in ranges[d0]
   strict.append([d0,code,nm[k[:5]],k[4],row(k),len(sub)])
   gs=gindex[code,nm[k[:5]]]
   identity.append([d0,code,nm[k[:5]],gs])
 fields=0; differences=[]; district_stats={}; townseen={d:set() for d in ranges}
 for k in stat:
  if k[4:]!=('0000','0000'):continue
  d=''+k[2];district=county+'第'+d+'选区'
  if k[3]=='000':
   sub=[j for j in stat if j[:3]==k[:3] and j[3]!='000' and j[4:]==('0000','0000')]
   expected=report['district'][county][str(int(d))]
   check_parent=[x for x in parent['candidacies'] if x['contest_id']=='legislative:2020:regional:'+county+':'+district]
   check_parent={x['ballot_number']:x['votes'] for x in check_parent}
   district_stats[d]=stat[k]
  else:
   sub=[j for j in stat if j[:4]==k[:4] and j[4]!='0000' and j[5]=='0000']
   town=map_towns['10'+cid+k[3]]
   townseen[d].add(town);expected=report['town'][county][town]
   check_parent={x['number']:x['votes'] for x in parent['rows'] if x['level']=='town' and x['electorate']=='regional' and x['county']==county and x['town']==town and x['district']==district}
  if grp([row(j) for j in sub])!=row(k): differences.append([k,'officialHierarchy'])
  if expected!=stat[k]:differences.append([k,'parentStatistics',expected,stat[k]])
  if check_parent!=cand[k]:differences.append([k,'parentVotes',check_parent,cand[k]])
  fields+=len(row(k))
 assert all(townseen[d]==set(ranges[d]) for d in ranges)
 assert grp(list(district_stats.values()))==report['county'][county]
 n=sum(len(x[4])-4 for x in strict)
 ids=[(x[1],x[2]) for x in strict]
 assert len(set(ids))==len(ids)
 out[cid]=dict(county=county,villageRows=len(strict),candidateVoteCells=n,coreStatistics=len(strict)*4,independentStoredParentChecks=fields+4,differences=differences,districtStatistics=district_stats,uniqueHistoricalReferenceIdentities=sum(len(x[3])==1 for x in identity),referenceHold=[x for x in identity if len(x[3])!=1],strictRows=strict)
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
for k,v in out.items():
 print(k,{a:b for a,b in v.items() if a!='strictRows'})
