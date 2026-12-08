"""Verify structured research; optionally pass baseline task library, roster and original PDFs."""
import argparse,csv,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--task-library',type=Path)
p.add_argument('--baseline-roster',type=Path)
p.add_argument('--pdf-dir',type=Path)
args=p.parse_args()
d=Path(__file__).parent
e=json.loads((d/'evidence.json').read_text())
rows=e['rows']
with (d/'new-field-observations.csv').open(newline='') as f:
 c=list(csv.DictReader(f))
vals=lambda r:{k:'' if v is None else str(v).lower() if isinstance(v,bool) else str(v) for k,v in r.items()}
assert c==list(map(vals,rows))
assert len(rows)==len({(r['date'],r['office'],r['contest'],r['name']) for r in rows})==10
assert {r['date'] for r in rows}=={'1990-01-20'}
assert all(r['county']=='臺中縣' and all(r[x] is None for x in ('ballot_number','votes','party_recommendation')) for r in rows)
assert e['closed_tasks']==[]
towns=[r for r in rows if r['office']=='township']
assert len(towns)==4 and sum(r['incumbent_at_election'] is True for r in towns)==1
assert {r['name'] for r in towns if r['election_outcome']=='gazette_elected'}=={'余振瑩'}
assert {r['name'] for r in towns if r['election_outcome']=='gazette_not_elected'}=={'李文峰'}
assert {r['name'] for r in towns if r['election_outcome']=='elected_term_roster_only'}=={'王瑞宏'}
assert len([r for r in towns if r['contest']=='龍井鄉' and r['election_outcome'] is None])==1
council=[r for r in rows if r['office']=='council']
assert len(council)==6 and sum(r['gender']=='女' for r in council)==1
assert all(r['contest']=='第七選區' and r['officeholding_party_label']=='國民黨' for r in council)
for r in rows:
 pages=list(map(int,r['pdf_pages'].split(';')))
 assert set(pages)<=set(e['sources'][r['source_id']]['review_pdf_pages'])
 if r['source_id']=='lj': assert [p-1 for p in pages]==list(map(int,r['printed_pages'].split(';')))
 if r['source_id']=='wq': assert [p+200 for p in pages]==list(map(int,r['printed_pages'].split(';')))
if args.task_library:
 tasks={row['taskId']:row for row in json.loads(args.task_library.read_text())['records']}
 for office,ids in e['task_ids'].items():
  for i in ids:
   assert (tasks[i]['year'],tasks[i]['office'],tasks[i]['county'])==(1990,office,'原台中县')
if args.baseline_roster:
 with args.baseline_roster.open(newline='') as f:
  roster=[r['name_as_displayed'] for r in csv.DictReader(f)]
 assert len(roster)==len(set(roster))==55 and {r['name'] for r in council}<=set(roster)
if args.pdf_dir:
 for k,n in [('tp','taiping'),('wq','wuqi.pdf'),('lj','longjing.pdf')]:
  b=(args.pdf_dir/n).read_bytes()
  assert (len(b),hashlib.sha256(b).hexdigest())==(e['sources'][k]['bytes'],e['sources'][k]['sha256'])
print('PASS: 3 source manifests, 10 structured rows, prior roster matches, no manufactured votes/number/nomination or closed tasks')
