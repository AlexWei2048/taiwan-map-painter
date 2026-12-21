#!/usr/bin/env python3
"""Replay official village-grain 2020 regional legislative rows for Pingtung and Taichung.
Use fixed archive members extracted in current directory. Output proof only."""
import csv,json,sys,collections,hashlib
from pathlib import Path
root=Path(sys.argv[1])
read=lambda p:json.loads((root/p).read_text())
parent=read('assets/history-legislative-2020.json')
report=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
map_towns={x['id']:x['name'] for x in read('assets/map-base.json')['towns']}
policies={'10013': ('屏东县', {'01': ('屏东市', '长治乡', '麟洛乡', '九如乡', '里港乡', '盐埔乡', '高树乡', '内埔乡', '三地门乡', '雾台乡', '玛家乡'), '02': ('潮州镇', '东港镇', '恒春镇', '万丹乡', '万峦乡', '竹田乡', '新埤乡', '枋寮乡', '新园乡', '崁顶乡', '林边乡', '南州乡', '佳冬乡', '琉球乡', '车城乡', '满州乡', '枋山乡', '泰武乡', '来义乡', '春日乡', '狮子乡', '牡丹乡')}), '66000': ('台中市', {'01': ('大甲区', '清水区', '梧栖区', '外埔区', '大安区'), '02': ('沙鹿区', '乌日区', '大肚区', '龙井区', '雾峰区'), '03': ('后里区', '神冈区', '潭子区', '大雅区'), '04': ('西屯区', '南屯区'), '05': ('北区', '北屯区'), '06': ('中区', '东区', '南区', '西区'), '07': ('太平区', '大里区'), '08': ('丰原区', '东势区', '新社区', '石冈区', '和平区')})}
files=['elbase','elcand','elctks','elprof']
archive={n:list(csv.reader(Path(n+'.csv').open(encoding='utf-8-sig'))) for n in files}
out={}
for cid,(county,ranges) in policies.items():
 def scope(src): return [r for r in archive[src] if r[0:2]==[cid[:2],cid[2:]] and r[2] in ranges]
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
 geo=read(f'assets/village-history/2019-11-21/{cid}.json')
 gindex=collections.defaultdict(list)
 for f in geo:
  if f.get('d') and f.get('nameOfficial'):gindex[f['townId'],f['nameOfficial']].append(f['id'])
 for k in stat:
  checks(k)
  if k[3]!='000' and k[4]!='0000' and k[5]=='0000':
   assert k[:5] in nm, k
   sub=[j for j in stat if j[:5]==k[:5] and j[5]!='0000']; assert sub and grp([row(j) for j in sub])==row(k)
   code=cid+k[3]; town=map_towns[code];d0=k[2]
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
   town=map_towns[cid+k[3]]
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
