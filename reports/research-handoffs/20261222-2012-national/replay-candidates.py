import csv,collections as C,json,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
def rows(t,f):return ([v.strip().lstrip("'") for v in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
root=Path('../../main/assets');leg=json.load(open(root/'history-legislative-2012.json'));pre=json.load(open(root/'history-president-2012.json'))
out={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 party={r[0]:norm(r[1]) for r in rows(t,'elpaty')};pname=lambda p:'无党籍' if p=='无党籍及未经政党推荐' else p
 reg={}
 for r in rows(t,'elcand'):
  if t=='president' and r[15]=='Y':continue
  key=(norm(names[tuple(r[:2])+('00','000','0000')]),r[2],r[5]) if t=='regional' else ('','',r[5])
  reg[key]=[norm(r[6]),pname(party[r[7]]),r[14] in ['*','!'],r[8],r[13]]
 form=pre if t=='president' else leg
 contests={x['contest_id']:x for x in form['contests']}
 good=[];bad=[];missing=[];seen=set()
 for x in form['candidacies']:
  c=contests[x['contest_id']]
  if c['electorate']!=('regional' if t=='president' else t):continue
  d=re.search(r'第(\d+)选区',c['district_name'])
  key=(norm(c['county_name']),d.group(1).zfill(2),str(x['ballot_number'])) if t=='regional' and d else ('','',str(x['ballot_number']))
  if t=='party':
   keys=[k for k,v in reg.items() if v[0]==norm(x['candidate_name'])]
   if len(keys)==1:key=keys[0]
  a=reg.get(key);b=[norm(x['candidate_name']),pname(norm(x['party_name'])),x['elected_official']]
  if a is None:missing.append([key,b]);continue
  seen.add(key)
  # party rows are party-list participants, elected is not a marker of all participating parties
  if (a[:2] if t=='party' else a[:3])!=(b[:2] if t=='party' else b):bad.append([key,a,b]);continue
  good.append([key,x['candidacy_id'],a[3:]])
 out[t]={'good':good,'mismatch':bad,'missing':missing,'unmatchedSource':[(k,v) for k,v in reg.items() if k not in seen]}
 print(t,len(good),len(bad),len(missing),len(out[t]['unmatchedSource']),bad[:4])
Path('candidate-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
