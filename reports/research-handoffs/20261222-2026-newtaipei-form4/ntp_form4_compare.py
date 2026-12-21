import sys,json,re,collections as C,hashlib
from pathlib import Path
repo=Path(sys.argv[1])
pages=Path('cecnew/form4.txt').read_text().split('\f')
keyNames=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def read(page,n,m):
 stats=m=='stats'
 expected=8 if stats else n
 result=[]
 started=False
 for i,line in enumerate(pages[page-1].splitlines(),1):
  s=line.strip()
  if not s or s.startswith('編造單位') or s.startswith('列印日期'):continue
  row=re.split(r'\s{2,}',s)
  if len(row)==1:
   if started and result and result[-1][0].endswith('、') and re.fullmatch('[\u3400-\U00030000、（）()．]+',s):
    result[-1][0]+=s
   continue
  if not (len(row)==expected+1 and re.search(r'[\u3400-\U00030000]',row[0]) and all(re.fullmatch(r'[\d,]+(?:\.\d+)?',k) for k in row[1:])):continue
  nums=[float(x) if '.' in x else int(x.replace(',','')) for x in row[1:]]
  if stats:
   v,iv,b,issuedNo,issued,remaining,e,pct=nums
   assert v+iv==b and b+issuedNo==issued and issued+remaining==e and (abs(pct-100*b/e)<=.011 if e else pct==0),(page,i,row)
   nums=[e,b,v,iv]
  started=True
  result.append([row[0].replace(' ',''),nums,i])
 return result

out={}
for district,ballot,start,end,n in [(12,'plains',119,198,7),(13,'mountain',199,282,6)]:
 x=json.loads((repo/f'assets/village-elections/2026-council-{ballot}/65000.json').read_text())
 parent=next(u for u in json.loads((repo/'assets/history-2026.json').read_text()).get('candidacies',[]) if False) if False else None
 candidates={int(c['number']):c['id'] for c in x['candidates'] if c['contestId']==f'council:65000:{district}'}
 assert len(candidates)==n
 from_main={(u['townOfficial'],u['nameOfficial']):u for u in x['units']}
 assert len(from_main)==len(x['units'])
 orig={}; bytown=C.defaultdict(list); parents={}; conflicts=[];overlap=C.Counter();current=None
 for number in range(start,end+1,2):
  a,b=read(number,n,'votes'),read(number+1,n,'stats')
  assert len(a)==len(b) and a and len(a)>=4,(number,len(a),len(b))
  if number==145:
   assert a[-1][0]==b[-1][0]=='中山里、'
   assert all(re.search(r'^\s*大園里\s*$',pages[i-1],re.M) for i in (147,148))
   a[-1][0]+= '大園里'; b[-1][0]+= '大園里'
  for (name,vs,r),(na,counts,s) in zip(a,b):
   assert name==na,(number,r,s,name,na)
   assert sum(vs)==counts[2],(number,r,vs,counts)
   if name.endswith('區') and '、' not in name:
    assert name not in parents, (name,number);current=name;parents[name]=[vs,counts,number];continue
   assert current,(number,r,name)
   key=(current,name);assert key not in orig,key
   bytown[current].append(vs+counts)
   entry=dict(town=current,officialName=name,votes=[[candidates[i+1],c] for i,c in enumerate(vs)],
    statistics=dict(zip(keyNames,counts)),pages=[number,number+1],textRows=[r,s],
    scope='combined_original' if '、' in name else 'single_village')
   if number==145 and name=='中山里、大園里':entry['labelContinuesOnPages']=[147,148]
   orig[key]=entry
   formal=from_main.get(key)
   if not formal:
    overlap['notExactOnMain']+=1
    overlap['missingExactVotes']+=n
    overlap['missingExactStats']+=4
    if counts[0]==0:overlap['originalExplicitZeros']+=1
    continue
   overlap['exactKey']+=1
   if dict(formal['votes'])==dict(entry['votes']):overlap['exactVotes']+=n
   else:overlap['voteConflict']+=1;conflicts.append(dict(town=current,name=name,kind='votes',official=entry['votes'],formal=formal['votes']))
   ss=formal['statistics']
   if all(ss.get(k)==v for k,v in entry['statistics'].items()):overlap['exactStats']+=4
   else:
    overlap['statsDifferent']+=1
    for k,v in entry['statistics'].items():
     if ss.get(k) is None:overlap['formalMissingSupportedStats']+=1
     elif ss[k]!=v:overlap['realStatDiff']+=1;conflicts.append(dict(town=current,name=name,kind=k,official=v,formal=ss[k]))
 assert set(parents)==set(bytown)
 for k, rows in bytown.items():
  a,b,page=parents[k]
  assert [sum(f) for f in zip(*rows)]==a+b,(k,page,[sum(f) for f in zip(*rows)],a+b)
 for u in from_main.keys()-orig.keys():
  if from_main[u]['unitType']=='unresolved':overlap['formalUnresolvedLabelWithoutExactMatch']+=1
  else:overlap['formalDifferentLabel']+=1
 print(district,len(orig),len(parents),sum('、' in x[1] for x in orig),dict(overlap),flush=True)
 out[ballot]=dict(district=district,units=list(orig.values()),parentCount=len(parents),countyTotals=[sum(f) for f in zip(*(va+st for va,st,_ in parents.values()))],comparison=overlap,conflicts=conflicts)
(Path('cecnew/ntp-form4-proof.json')).write_text(json.dumps(dict(schemaVersion=1,source='https://web.cec.gov.tw/api/file/42a69eb4-8ea0-45c1-a0d3-46a7738b7747.pdf',sha256=hashlib.sha256(Path('cecnew/form4.pdf').read_bytes()).hexdigest(),data=out),ensure_ascii=False,separators=(',',':'))+'\n')
