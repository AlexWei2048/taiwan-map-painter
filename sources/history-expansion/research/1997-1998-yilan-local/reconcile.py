"""Reproduce against repository root: python .../reconcile.py PDF_DIRECTORY [--write]."""
import collections
import csv
import hashlib
import json
import pathlib
import re
import subprocess
import sys

data_dir=pathlib.Path(sys.argv[1]).resolve()
here=pathlib.Path(__file__).resolve().parent
towns=dict(zip('宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉'.split(),
               '宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡'.split()))
sources={
 'mayor':('c71207da-f04a-4f2a-9ecc-0737fed2af34','d095c700d23ab00e6b737edc72b70bd8dbb9c6b702115e0c8906c6925c6984dd'),
 'township':('3d0bd255-dfe6-4cad-9081-1b592ef69752','ab9f8680446cacd8faba8befa5edf1b3a0794005d29d99a4d282df5bc05bab34'),
 'council':('3917cc1e-42bc-46e3-aec6-2c9c20b9246d','58b415a8887b7e538718679d6df2648e0c8154e8aacfe679c1e9f7f40a6dd88c')}
def get(office):
 ident,digest=sources[office]
 p=data_dir/(ident+'.pdf')
 assert hashlib.sha256(p.read_bytes()).hexdigest()==digest
 return subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).split('\f')
def csvfile(name,fields,rows):
 import io
 s=io.StringIO()
 w=csv.writer(s,lineterminator='\n')
 w.writerow(fields.split())
 w.writerows(rows)
 p=here/name
 if '--write' in sys.argv: p.write_text(s.getvalue())
 else: assert p.read_text()==s.getvalue(), name
def load(y): return json.loads(pathlib.Path(f'assets/history-local-{y}.json').read_text())
y97,y98=load(1997), load(1998)
short=':宜兰县:regional:'
candidates=[]; summary=[]; candvotes=collections.Counter(); district_votes=collections.Counter()
candidate_pat=re.compile(r'^\s*(?:([\u4e00-\u9fff]{3})\s+)?(\d+)\s+(.+?)\s+([男女])\s+(?:(\D+?)\s+)?([\d,]+)\s+([是否])\s*$')
for office,d,y,n in [('mayor',y97,1997,2),('township',y98,1998,31)]:
 prefix=f'{y}-{office}'+short
 formal={x['candidacy_id']:x for x in d['candidacies'] if x['candidacy_id'].startswith(prefix)}
 found=set(); town='宜蘭縣'; town_sequence=iter(towns)
 for page,text in enumerate(get(office),1):
  for line in text.splitlines():
   st=line.split()
   m=candidate_pat.fullmatch(line)
   if not m: continue
   explicit,num,name,sex,party,votes,won=m.groups()
   if office=='township' and num=='1': town=next(town_sequence)
   if explicit: assert town==explicit
   district=towns.get(town,'宜兰县')
   k=prefix+district+':'+num
   assert k not in found
   found.add(k); b=formal[k]
   count=int(votes.replace(',',''))
   norm=lambda s: ''.join(s.split())
   assert (count,won=='是',sex)==(b['votes'],b['elected_official'],b['gender'])
   assert norm(name)==norm(b['candidate_name_official']), (name,b)
   if party: assert norm(party)==norm(b['party_name_official']), (party,b)
   candidates.append([y,office,town,num,name,sex,party or '',count,won,page,b['party_name_official'],k])
   if office=='mayor': candvotes[num]=count
   else: district_votes[district]+=count
 assert len(found)==n and found==set(formal)
assert len(district_votes)==12
assert district_votes=={x['district_name']:x['valid_votes'] for x in y98['contests'] if x['contest_id'].startswith('1998-township'+short)}
text=get('mayor')[0]
town=None; town_sequence=iter(towns); sub=collections.Counter(); true=[]
formal={(r['town'],r['number']):r['votes'] for r in y97['rows'] if r['county']=='宜兰县' and r['type']=='mayor' and r['level']=='town'}
for line in text.split('得 票 數',1)[1].splitlines():
 st=line.split()
 if not st: continue
 explicit=st.pop(0) if st[0] in towns else None
 if not st: continue
 num,name,value=st
 if num=='1': town=next(town_sequence)
 if explicit: assert town==explicit
 v=int(value.replace(',','')); sub[num]+=v
 true.append((towns[town],num))
 assert v==formal[towns[town],num]
 summary.append((town,num,name,v,1))
assert len(true)==len(set(true))==len(formal)==24 and candvotes==sub
assert sum(sub.values())==226858
scope='\n'.join(get('council')[2].split('各選舉區範圍如下:')[1].splitlines())
primary=['三星鄉及大同鄉之非山地原住民','蘇澳鎮及南澳鄉之非山地原住民','宜蘭市、頭城鎮、礁溪鄉、壯圍鄉、員山鄉三星鄉、大同鄉之山地原住民','羅東鎮、蘇澳鎮、五結鄉、冬山鄉及南澳鄉之山地原住民']
scope=''.join(scope.split())
b={r['district_number']:r for r in y98['contests'] if r['election_id']=='1998-council' and r['county_id']=='宜兰县'}
scope_rows=[]
for n,p in enumerate(['宜蘭市','頭城鎮','礁溪鄉','員山鄉','壯圍鄉','羅東鎮','五結鄉','冬山鄉']+primary,1):
 assert p+'。' in scope
 covered=set(towns[x] for x in re.findall(r'[\u4e00-\u9fff]{2}[市鎮鄉]',p))
 assert covered==set(b[n]['scope_names']),(n,covered)
 scope_rows.append((n,p,'、'.join(b[n]['scope_names']),b[n]['electorate'],3))
csvfile('candidate-crosscheck.csv','year office town_original ballot_number name_original sex_original recommendation_original votes elected_original page existing_recommendation candidacy_id',candidates)
csvfile('1997-town-vote-crosscheck.csv','town_original ballot_number candidate_original votes page',summary)
csvfile('1998-council-scope-crosscheck.csv','district_number scope_original existing_place_names electorate page',scope_rows)
print('33 candidate rows, 24 township vote cells, 12 electoral scopes; distinct sources and checks passed')
