import hashlib,json,sys
from pathlib import Path
e=json.loads(Path(__file__).with_name('evidence.json').read_text())
db=json.loads(Path(sys.argv[1]).read_text())
c=next(x for x in db['contests'] if x['id']==e['contestId'])
assert c['date']==e['date'] and c['term']==e['term']
row=next(x for x in c['partial_candidate_returns']['rows'] if x['name']==e['record']['name'])
assert all(row[k]==v for k,v in e['record'].items())
assert c['turnout'] is None and next(r for r in c['partial_candidate_returns']['rows'] if r['name']=='黃寶川')['votes'] is None
assert e['source']['noticeDate']>e['date']
if len(sys.argv)>2:
 assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest()==e['source']['sha256']
print('OK: notice source, existing winner values and unresolved data')
