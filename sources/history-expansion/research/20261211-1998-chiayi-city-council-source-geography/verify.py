from html.parser import HTMLParser
import re,json,sys
from pathlib import Path
class Table(HTMLParser):
 def __init__(self):
  super().__init__(); self.rows=[]; self.row=None; self.cell=None
 def handle_starttag(self,t,a):
  if t=='tr': self.row=[]
  if t=='td' and self.row is not None:self.cell=[]
 def handle_data(self,d):
  if self.cell is not None:self.cell.append(d)
 def handle_endtag(self,t):
  if t=='td' and self.cell is not None:self.row.append(''.join(self.cell).strip());self.cell=None
  if t=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
def rows(path):
 p=Table();p.feed(Path(path).read_text());return p.rows
def parse_candidates(path):
 for r in rows(path):
  if len(r)==10 and r[0].startswith('嘉義市第') and r[2].isdigit():yield (1 if '第一' in r[0] else 2,int(r[2])),r

import csv
import hashlib
from collections import Counter

ROOT = Path(sys.argv[1])
RAW = Path(sys.argv[2])
EVIDENCE = Path(__file__).with_name('evidence.json')
def read_json(p):
 return json.loads(p.read_text())
def load_csv(n):
 with (RAW/n).open(encoding='utf-8-sig', newline='') as f:
  return list(csv.reader(f))
def cec(n):
 return [r for r in load_csv(n+'.csv') if r[:2]==['01','020']]
def party(p):
 return '無黨籍及未經政黨推薦' if p in {'無','無黨籍及未經政黨推薦'} else p
def clean(s):
 return ''.join(s.split())
def voted(m):
 return m.strip() in {'*','!'}

metadata = read_json(Path(__file__).with_name('sources.json'))
for name,s in metadata['files'].items():
 assert hashlib.sha256((RAW/name).read_bytes()).hexdigest()==s['sha256'], name

j=read_json(ROOT/'assets/history-local-1998.json')
pref='1998-council:嘉义市:regional:第'
base={(int(x['contest_id'].removeprefix(pref)[0]),int(x['ballot_number'])):x for x in j['candidacies'] if x['contest_id'].startswith(pref)}
contests={x['district_number']:x for x in j['contests'] if x['contest_id'].startswith(pref)}
cnames={(int(r[2]),int(r[5])):r for r in cec('elcand')}
cvotes={(int(r[2]),int(r[6])):r for r in cec('elctks') if r[3]=='000'}
ctown={(int(r[2]),int(r[6])):r for r in cec('elctks') if r[3]!='000'}
pnames=dict(load_csv('elpaty.csv'))
assert party(pnames['99'])=='無黨籍及未經政黨推薦'
nccu=dict(parse_candidates(RAW/'n98-city'))
with (RAW/'chiayi98.csv').open(encoding='utf-8-sig', newline='') as f:
 tv={(int(re.search(r'第(\d)選區',r['選區'])[1]),int(r['號次'])):r for r in csv.DictReader(f)}
assert set(base)==set(cnames)==set(cvotes)==set(nccu)==set(tv) and len(base)==38
assert len(cec('elcand'))==len(cvotes)==len(ctown)==38 and len(cec('elctks'))==76
candidates=[]
for k,b in sorted(base.items()):
 n,v,c,t=nccu[k],cvotes[k],cnames[k],tv[k]
 assert int(ctown[k][3])==k[0] and int(ctown[k][7])==int(v[7])
 assert ctown[k][9].strip()=='*'
 assert all(t[k2]==q for k2,q in [('選舉名稱','1998年縣市議員選舉'),('縣市','嘉義市'),('村里','')])
 name=clean(b['candidate_name_official'])
 votes=b['votes']
 gender=b['gender']
 pos=b['incumbent_at_election']
 win=b['elected_official']
 bp=party(b['party_name_official'])
 assert clean(n[1])==clean(c[6])==clean(t['候選人'])==name
 assert int(n[6])==int(v[7])==int(t['得票數'])==votes
 assert (n[8]=='Y')==voted(c[14])==voted(v[9])==voted(t['當選註記'])==win
 assert (n[9]=='Y')==(c[13]=='Y')==pos
 assert {'M':'男','F':'女'}[n[3]]=={'1':'男','2':'女'}[c[8]]==gender
 assert n[5]==party(pnames[str(int(c[7]))])==t['政黨']==bp
 assert abs(float(n[7].rstrip('%'))-b['vote_share'])<=0.0051
 assert abs(float(v[8])-b['vote_share'])<=0.0051
 candidates.append(dict(id=b['candidacy_id'],district=k[0],ballotNumber=k[1],name=name,party=bp,mainPartyRaw=b['party_name_official'],gender=gender,incumbent=pos,elected=win,votes=votes,CECMarkRaw=v[9],NCCUMarkRaw=n[8],TaiwanVotesMarkRaw=t['當選註記']))

def read_scope(d):
 s=(RAW/('n98-geo9' if d==1 else 'n98-geo:')).read_text()
 from html import unescape
 s=unescape(s)
 match=re.search(r'嘉義市第[一二]選區([東西]區)</a></td>(.*?)</table>',s,re.S)
 assert match
 ns=list(map(int,re.findall(r'<td[^>]*>(\d+)</td>',match[2])))
 assert len(ns)==4
 return match[1],ns
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
profiles=sorted([r for r in cec('elprof') if r[3]=='000'],key=lambda r:r[2])
ctprofiles={int(r[2]):r for r in cec('elprof') if r[3]!='000'}
ctnames={int(r[2]):r[5] for r in cec('elbase') if r[3]!='000'}
nprofiles={0:next(r for r in rows(RAW/'n98') if r[0]=='嘉義市')}
for r in rows(RAW/'n98-district'):
 if len(r)==15 and r[0].startswith('嘉義市第'):
  nprofiles[1 if '第一' in r[0] else 2]=r
assert len(profiles)==len(nprofiles)==3
summaries=[]
for p in profiles:
 d=int(p[2])
 vals=[int(p[i]) for i in [9,8,6,7]]
 np=nprofiles[d]; assert vals==[int(np[i]) for i in [2,9,10,11]]
 assert vals[0]>=vals[1]==vals[2]+vals[3]
 subset=[r for r in candidates if not d or r['district']==d]
 assert sum(r['votes'] for r in subset)==vals[2]
 assert len(subset)==int(p[11])==int(np[3])
 assert sum(r['elected'] for r in subset)==int(p[12])==int(np[6])
 scope=None
 town_metadata_warning=None
 if d:
  assert vals==[contests[d][k] for k in keys]
  scope, ns=read_scope(d); assert ns==vals
  assert vals==[int(ctprofiles[d][i]) for i in [9,8,6,7]] and ctnames[d]==scope
  town_metadata_warning=dict(CECtown_raw=ctprofiles[d][10:16],CECcontest_raw=p[10:16],reason='Town records match on the four vote statistics only; population/candidate/elected metadata differs from contest despite single-town scope; do not import those town metadata.') 
  assert set(r['鄉鎮市區'] for k,r in tv.items() if k[0]==d)=={scope}
  assert contests[d]['scope_names']==[{'東區':'东区','西區':'西区'}[scope]]
  assert contests[d]['seats']==int(p[12])
  assert f'{scope}({int(p[12])}位議員)' in (RAW/'cycc5').read_text()
 summaries.append(dict(district=d,scope=scope,profile=dict(zip(keys,vals)),candidateCount=len(subset),electedCount=int(p[12]),townMetadataWarning=town_metadata_warning))
assert [s['district'] for s in summaries]==[0,1,2]
assert all(summaries[0]['profile'][k]==summaries[1]['profile'][k]+summaries[2]['profile'][k] for k in keys)

ids={'1e38d8dd194480c9aba2fbce':'geography_verification','8753b366adeaf25cddf0ef29':'boundary_verification','97074f99e7e813236938c56f':'source_verification'}
ts=read_json(ROOT/'reports/backfill-task-library.json')['records']
ledger=read_json(ROOT/'sources/backfill-research-ledger.json')['tasks']
assert not set(ids)&set(ledger)
assert {t['taskId']:t['field'] for t in ts if t['taskId'] in ids and t['auditStatus']=='unverified' and t['year']==1998 and t['county']=='嘉义市' and t['office']=='council'}==ids
payload=dict(election=dict(date='1998-01-24',term=5,county='嘉義市',office='council',electorate='regional'),tasks={k:dict(field=v,proposal='partial_only_no_statutory_map' if v=='boundary_verification' else 'review_for_verification') for k,v in ids.items()},candidates=candidates,summaries=summaries)
payload['sourceReview']={
 'candidate_name/ballot_number/party_name/votes/elected_official': dict(nccu='record',cec='record',taiwanvotes='record',decision='agree_same_scope',locator=['n98-city','elcand.csv','elctks.csv','chiayi98.csv']),
 'gender/incumbent_at_election': dict(nccu='record',cec='record',taiwanvotes='no_record',decision='two_match_taiwanvotes_csv_does_not_supply_these_fields',locator=['n98-city','elcand.csv','chiayi98.csv']),
 'registered_voters/ballots_cast/valid_votes/invalid_votes': dict(nccu='record',cec='record',taiwanvotes='no_record',decision='two_match_taiwanvotes_candidate_csv_only',locator=['n98','n98-district','n98-geo9','n98-geo:','elprof.csv','chiayi98.csv']),
 'district_town_mapping': dict(nccu='record',cec='record',taiwanvotes='record',decision='agree_for_district_to_town_mapping_only',external=['cycc5']),
}
if '--write' in sys.argv:
 EVIDENCE.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
else:
 assert read_json(EVIDENCE)==payload
print('PASS: 38 candidate keys and matched names/votes/recommendation/elected across NCCU, CEC and TaiwanVotes; 38 gender/incumbency fields match NCCU and CEC; 20 profile cells and 2 town mappings reconcile; three open task IDs verified.')
