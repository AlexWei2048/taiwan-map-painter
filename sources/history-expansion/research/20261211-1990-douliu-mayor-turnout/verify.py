"""Verify the 1990 city summary against the official workbook and current task/baseline."""
import hashlib
import json
from pathlib import Path
import sys
import xlrd

here = Path(__file__).resolve().parent
r = Path(sys.argv[1])
src = Path(sys.argv[2])
def read(p):
    return json.loads(p.read_text(encoding='utf-8'))

e = read(here / 'evidence.json')
assert hashlib.sha256(src.read_bytes()).hexdigest() == e['source']['sha256']
s = xlrd.open_workbook(src).sheet_by_name(e['source']['sheet'])
assert '市長選舉概況' in s.cell_value(1, 0)
assert '本縣選委會' in ''.join(str(x) for x in s.row_values(14))
row = s.row_values(5)
assert row == e['rawRow']
assert [i for i in range(s.nrows) if s.cell_value(i,1)=='79/1/20'] == [5]
p = e['proposedProfile']
assert [p[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes','candidate_count','male_candidates')] == [int(row[i]) for i in (2,6,7,8,3,4)]
assert p['registered_voters'] >= p['ballots_cast'] == p['valid_votes'] + p['invalid_votes']
assert round(100*p['ballots_cast']/p['registered_voters'],2)==row[10]==75.92
assert row[5]=='-' and p['female_candidates']==p['candidate_count']-p['male_candidates']==0
assert ''.join(row[9].split())=='李延敬'==e['electedOriginalName']
queues=read(r/'reports/backfill-task-library.json')['records']
expected=e['taskIds']
assert {x['taskId']:x['field'] for x in queues if x['taskId'] in expected
        and x['year']==1990 and x['office']=='township' and x['county']=='云林县'
        and x['auditStatus']=='unverified'}==expected
ledger=read(r/'sources/backfill-research-ledger.json')['tasks']
assert all('斗六' not in json.dumps(ledger.get(k),ensure_ascii=False) for k in expected)
coverage=(r/'history-coverage.js').read_text(encoding='utf8')
assert 'yunlin1990FourTownPath' in coverage and 'yunlin1990FollowupPath' in coverage
assert all(v not in coverage for v in ('56384','42805','李延敬'))
four=read(r/'sources/history-expansion/research/1990-yunlin-townships-yearbooks/evidence.json')
later=read(r/'sources/history-expansion/research/1990-yunlin-gukeng-tuku-kouhu/evidence.json')
assert '斗六' not in json.dumps([four,later],ensure_ascii=False)
n=read(r/'assets/history-local-1998.json')
n=next(x for x in n['contests'] if x['contest_id']=='1998-township:云林县:regional:斗六市')
assert [n[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]==[int(s.cell_value(7,i)) for i in (2,6,7,8)]
assert all(x is None for x in e['withheld'].values())
print('PASS: exact 1990 row, workbook SHA-256, four turnout fields, candidate-count arithmetic, 1998 control, two task IDs and duplicate checks.')
