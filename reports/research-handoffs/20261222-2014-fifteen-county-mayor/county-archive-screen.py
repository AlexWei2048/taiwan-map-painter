import json,csv,collections as C
from pathlib import Path
h=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'))
def read(n):return [[x.strip("'") for x in r] for r in csv.reader(open(n,encoding='utf-8-sig')) if r]
base={(r[0]+r[1],r[3],r[4]):r[5] for r in read('county-elbase.csv')};v=C.defaultdict(dict);p={}
for r in read('county-elctks.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4]);assert r[6] not in v[k];v[k][r[6]]=int(r[7])
for r in read('county-elprof.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4]);assert k not in p;p[k]=[int(r[i]) for i in [9,8,6,7]]
cc={'10004':'新竹县','10005':'苗栗县','10007':'彰化县','10008':'南投县','10009':'云林县','10010':'嘉义县','10013':'屏东县','10002':'宜兰县','10015':'花莲县','10014':'台东县','10016':'澎湖县','10017':'基隆市','10018':'新竹市','10020':'嘉义市','09020':'金门县','09007':'连江县'}
out={}
for c,city in cc.items():
 vs={k:x for k,x in v.items() if k[0]==c};ps={k:x for k,x in p.items() if k[0]==c};issues=[];rows={};aggreg=C.Counter();stats=[0]*4
 formal=next(x for x in h['contests'] if x['election_id']=='2014-mayor' and x['county_name']==city)
 cand={x['ballot_number']:x['votes'] for x in h['candidacies'] if x['contest_id']==formal['contest_id']}
 if set(vs)!=set(ps):issues.append(['vote_stat_scope',len(set(vs)-set(ps)),len(set(ps)-set(vs))])
 for k,x in vs.items():
  q=ps.get(k)
  if not q:continue
  name=base.get(k);town=base.get((c,k[1],'0000'))
  if not name or not town:issues.append(['missing_scope_label',k,name,town])
  if set(x)!=set(cand) or sum(x.values())!=q[2] or q[2]+q[3]!=q[1] or q[1]>q[0]:issues.append(['row_conflict',k])
  aggreg.update(x);stats=[a+b for a,b in zip(stats,q)];rows[':'.join(k)]={'townOfficial':town,'nameOfficial':name,'stats':q,'votes':x}
 for n,z in cand.items():
  if aggreg[n]!=z:issues.append(['county_vote',n,aggreg[n],z])
 for i,k in enumerate(['registered_voters','ballots_cast','valid_votes','invalid_votes']):
  if stats[i]!=formal[k]:issues.append(['county_stat',k,stats[i],formal[k]])
 out[c]={'county':city,'units':len(rows),'votes':sum(len(x['votes']) for x in rows.values()),'statistics':4*len(rows),'countyStats':stats,'countyVotes':dict(aggreg),'issues':issues,'rows':rows}
 print(c,city,len(rows),out[c]['votes'],len(issues),issues[:2])
Path('county-archive-initial-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
