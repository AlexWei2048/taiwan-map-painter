"""Read-only: python replay-rerun.py REPO RESEARCH_DIR ORIGINAL_PDF_DIR"""
from collections import defaultdict
import hashlib,json,re,subprocess,sys
from pathlib import Path
base,here,raw=map(Path,sys.argv[1:])
def j(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
e=j(here/'evidence.json')
def page(key):
 p=raw/('604-'+key+'.pdf')
 assert sha(p)==e['sources'][key]['sha256']
 return subprocess.check_output(['pdftotext','-layout','-f','1','-l','1',str(p),'-'],text=True)
results,stations,notice=map(page,['results','precincts','notice'])
assert '重行選舉' in stations and '104年2月7日' in stations
assert '重行選舉當選人名單' in notice and '1043150046' in notice
number=lambda s:int(s.replace(',',''))
p={}
fld=('valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters')
for line in stations.splitlines():
 m=re.match(r'^\s*第\s+(\d{3})\s+投開票所\s+(\S+)\s+(.*?)\s*$',line)
 if not m:continue
 no,v,tail=m.groups();*tokens,rate=tail.split()
 assert no not in p and len(tokens)==10
 nums=list(map(number,tokens));p[no]={'station':no,'village':v,'candidate_votes':nums[:3],**dict(zip(fld,nums[3:])),'turnout_pct_printed':rate}
assert list(p.values())==e['precincts'] and len(p)==12
for c in e['candidates']:
 assert re.search(rf"\b{c['number']}\s+{c['name']}\s+{c['gender']}\s+\d+/\d+/\d+\s+{c['party_raw']}\s+{c['votes']:,}\s+{'是' if c['elected'] else '否'}",results)
assert re.search(r'黃浚豪\s+男\s+\S+\s+無\s+3,040',notice)
by=j(base/'assets/history-by-elections.json')
assert not any(r['id']==e['contest']['id'] or (r['date']==e['contest']['date'] and r['office']=='township' and r['county']=='彰化县' and r['district'] in ('線西鄉','线西乡')) for r in by['contests'])
d=j(base/'assets/history-local-2014.json')
orig=[c for c in d['contests'] if c['election_id']=='2014-township' and c['county_id']=='彰化县' and c['district_name']=='线西乡']
assert len(orig)==1 and orig[0]['election_date']=='2014-11-29'
assert len({x['village'] for x in p.values()})==8
stat=('registered_voters','ballots_cast','valid_votes','invalid_votes')
village=defaultdict(lambda:dict(votes=[0,0,0],statistics=dict.fromkeys(stat,0),stations=[]))
for x in p.values():
 assert sum(x['candidate_votes'])==x['valid_votes'] and x['valid_votes']+x['invalid_votes']==x['ballots_cast']<=x['registered_voters']
 y=village[x['village']];y['stations'].append(x['station'])
 for i,v in enumerate(x['candidate_votes']):y['votes'][i]+=v
 for k in stat:y['statistics'][k]+=x[k]
assert [sum(y['votes'][i] for y in village.values()) for i in range(3)]==[1882,3040,2666]
tot={k:sum(y['statistics'][k] for y in village.values()) for k in stat}
assert list(tot.values())==[13405,7709,7588,121]
print(json.dumps(dict(schemaVersion=1,status='ready-for-archive-review-not-core-or-by-election',coverage='isolated rerun only',taskKey=e['contest']['id'],contest=e['contest'],priorRegularContestId=orig[0]['contest_id'],sources=e['sources'],primary=dict(cec='record',nccu='unchecked',taiwanvotes='unchecked'),candidates=e['candidates'],statistics=tot,villageReturns=dict(village),stationReturns=list(p.values()),problems=['Do not coerce re-election to by-election or overwrite 2014.','No vote-day incumbent evidence; no village code or legal boundary certification.']),ensure_ascii=False,indent=2))
