import json,collections as C,re
from pathlib import Path
P=json.load(open('preflight.json'));H=json.load(open('/tmp/islnext/main/assets/history-local-2005.json'))
names=['Taipei County','Ilan County','Taoyuan County','Hsinchu County','Miaoli County','Taichung County','Changhua County','Nantou County','Yunlin County','Chia-I County','Tainan County','Kaohsiung County','Pingtung County','Taitung County','Hualien County','Penghu County','Keelung City','Hsinchu City','Taichung City','Chia-I City','Tainan City','Kinmen County','Lienchiang County']
codes=[f'100{i:02d}' for i in range(1,22)]+['09020','09007'];out={}
for l in open('F200500E.txt'):
 s=l.strip()
 for name,c in zip(names,codes):
  if s.startswith(name+' '):
   v=s[len(name):].split();assert len(v)==13,(name,v);out[c]=[int(v[i].replace(',','')) for i in [0,1,3,5,7,9,11]]
assert len(out)==23
res={};diff=[]
for c,d in P.items():
 con=next(x for x in H['contests'] if x['election_id']=='2005-mayor' and x['county_name']==d['city'])
 cand={x['ballot_number']:x for x in H['candidacies'] if x['contest_id']==con['contest_id']};co=C.Counter()
 for r in d['rows'].values():
  for k,v in r['votes'].items():co[cand[k]['party_name']]+=v
 a=[sum(co.values()),*[co[k] for k in ['中国国民党','民主进步党','新党','亲民党','台湾团结联盟','无党籍']]]
 if a!=out[c]:diff.append([c,d['city'],out[c],a,dict(co)])
 res[c]={'source':out[c],'replayed':a,'exact':a==out[c]}
print('exact',sum(x['exact'] for x in res.values()),'diffs',diff)
Path('nccu-check.json').write_text(json.dumps({'url':'https://vote.nccu.edu.tw/engcec/F200500E.PDF','fields':['valid_votes','KMT','DPP','NP','PFP','TSU','IND'],'cities':res,'differences':diff},ensure_ascii=False,indent=2))
