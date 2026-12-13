import hashlib, json, sys
from pathlib import Path
import xlrd

repo = Path(sys.argv[1])
xls = Path(sys.argv[2])
evidence = Path(__file__).with_name('evidence.json')
def read(p):
 return json.loads(p.read_text(encoding='utf8'))
def compact(s):
 return ''.join(s.split())

e=read(evidence)
assert hashlib.sha256(xls.read_bytes()).hexdigest()==e['source']['sha256']
s=xlrd.open_workbook(xls).sheet_by_name('3-6')
assert '市長選舉概況' in s.cell_value(1,0)
assert '本縣選委會' in ''.join(str(c) for c in s.row_values(14))
assert sum(s.cell_value(i,1)=='83/1/29' for i in range(s.nrows))==1
r=s.row_values(6)
assert r[0].startswith('第十二屆') and r[1]=='83/1/29'
assert compact(r[9])==e['electedOriginalName']=='楊鎮文'
v=e['proposedProfile']
assert [v[k] for k in ['registered_voters','candidate_count','male_candidates','ballots_cast','valid_votes','invalid_votes']]==[int(r[i]) for i in (2,3,4,6,7,8)]
assert r[5]=='-' and v['female_candidates']==v['candidate_count']-v['male_candidates']==0
assert v['registered_voters']>=v['ballots_cast']==v['valid_votes']+v['invalid_votes']
assert round(100*v['ballots_cast']/v['registered_voters'],2)==r[10]
old=read(repo/'assets/history-local-1994.json')
w=[r for c in old['partialTownshipReturns'] if c['county']=='雲林縣' for r in c.get('winners',[]) if r['town']=='斗六市']
assert len(w)==1 and w[0]['name']==e['electedOriginalName'] and all(w[0][k] is None for k in ('votes','ballot_number','party_recommendation'))
assert not any(c.get('district_name_official')=='斗六市' and c.get('election_id')=='1994-township' for c in old['contests'])
t94=read(repo/'reports/1994-township-backfill-queue.json')
t=next(r for r in t94['tasks'] if r['town']=='斗六市' and r['county']=='雲林縣')
assert t['known']==['winner_record'] and t['status']=='missing_complete_candidate_returns'
p=read(repo/'sources/history-1994-reviewed-town-profiles-20261202.json')
assert '斗六市' not in json.dumps(p,ensure_ascii=False)
n=read(repo/'assets/history-local-1998.json')
n=next(x for x in n['contests'] if x['contest_id']=='1998-township:云林县:regional:斗六市')
assert [n[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]==list(map(int,(s.cell_value(7,i) for i in (2,6,7,8))))
print('PASS: workbook hash, exact 1994 row and winner match, four vote fields and turnout close, task and main duplicate checks pass, neighboring 1998 four fields agree with main.')
