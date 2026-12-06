"""Verify archived public office terms and current effective candidacy keys.
From repository root: python path/to/verify.py <directory with hf02.jsonl, hf04.jsonl and hf05.jsonl>.
"""
import collections
import hashlib
import json
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
review = json.loads(pathlib.Path(__file__).with_name('review.json').read_text())
parsed = {}
for term, size in [('02', 165), ('04', 228), ('05', 231)]:
    raw = (root / f'hf{term}.jsonl').read_bytes()
    assert hashlib.sha256(raw).hexdigest() == review['sources'][f'roster_{term}']['sha256']
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == size and all(r['屆'] == int(term) for r in rows)
    parsed[term] = rows
raw = subprocess.check_output(['node', '-e', """
const load=require('./history-legislative.js').load,fs=require('node:fs');
const f=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url.split('?')[0],'utf8'))});
Promise.all([1995,2001].map(y=>load(y,f))).then(xs=>console.log(JSON.stringify(xs.flatMap(
  s=>s.candidacies.map(x=>[x.candidacy_id,x.incumbent_at_election]))))).catch(e=>{console.error(e);process.exitCode=1});
"""])
effective = dict(json.loads(raw))
def norm(s): return s.replace('/', '-')
for row in review['findings']:
    term = '02' if row['election_date'].startswith('1995') else '04'
    elected = row['election_date']
    candidates = [x for x in parsed[term] if x['委員姓名'].strip()==row['name_original']]
    assert len(candidates)<=1
    active = [x for x in candidates if norm(x['到職日']) <= elected and
              (x['是否離職']=='否' or norm(x['離職日期'])>elected)]
    assert bool(active)==row['determination']
    assert effective[row['candidacy_id']] is row['current_main']
    assert (row['determination'] != row['current_main']) == (row['action']=='propose_change')
    if 'roster_05' in row['sources']:
        cand, = [x for x in parsed['05'] if x['委員姓名'].strip()==row['name_original']]
        assert norm(cand['到職日'])=='2002-02-01'
assert collections.Counter(x['action'] for x in review['findings']) == {'propose_change':5,'retain_with_evidence':2}
print('7 unique polling-day checks: 5 proposed changes; 2 retained with independent evidence.')
