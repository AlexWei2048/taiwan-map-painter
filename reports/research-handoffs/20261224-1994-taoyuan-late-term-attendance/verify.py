#!/usr/bin/env python3
import argparse, json, pathlib, hashlib
HERE=pathlib.Path(__file__).resolve().parent
ROOT=HERE.parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('--preflight', action='store_true')
parser.add_argument('--originals', type=pathlib.Path)
args=parser.parse_args()
p=json.loads((HERE/'proof.json').read_text())
def sha(b): return hashlib.sha256(b).hexdigest()
a=(HERE/'roster.json').read_bytes();t=(HERE/'term.json').read_bytes()
assert sha(a)==p['source']['secondaryRoster']['sha256']
assert sha(t)==p['source']['secondaryTerm']['sha256']
r=json.loads(a);term=json.loads(t)['terms'][0]
assert r['total']==len(r['councilors'])==56
assert term['就職日']<=p['electionDate']<=term['任期屆滿日']
names={v['姓名'] for v in r['councilors']}
assert len(names)==56
if args.originals:
 for item in p['source']['originalScans']:
  assert sha((args.originals/item['file']).read_bytes())==item['sha256']
 assert sha((args.originals/'term-history.html').read_bytes())==p['source']['officialTermHistory']['sha256']
data=json.loads((ROOT/'assets/history-local-1994-council.json').read_text())
rows={(d['number'],c[0]):(c,d.get('incumbent_sources',{}).get(str(c[0]),{})) for d in data['districts'] if d['county']=='桃園縣' for c in d['candidates']}
assert len(p['fields'])==12
for x in p['fields']:
 c,s=rows[(x['district'],x['number'])]
 assert c[1]==x['name'] in names and c[2]==x['votes'] and c[3]==x['party'] and c[5]==x['elected']
 assert x['observedOnBothAttendancePages'] and x['proposed'] is True
 if args.preflight: assert s.get('value') is None
 else:
  assert s['value'] is True and s['original_name']==x['name'] and s['votes']==x['votes']
  assert s['source_sha256']==p['source']['originalScans'][2]['sha256']
  assert s['secondary_source_sha256']==p['source']['originalScans'][1 if x['name']=='張克安' else 0]['sha256']
  assert s['election_date']==p['electionDate'] and '43' in s['limitation']
assert rows[(9,2)][0][1]=='黃仁杞' and rows[(9,2)][1].get('value') is None
print('12 exact candidate identities and sourced incumbent fields; distinct names retained; ' + ('preflight' if args.preflight else 'candidate data verified') + ('; three original scans and term chronology hashes matched' if args.originals else ''))
