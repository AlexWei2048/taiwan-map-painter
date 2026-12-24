#!/usr/bin/env python3
"""Recheck exact text scope against the 2024 official CEC alternative. Original PDF read-only."""
import json,hashlib,pathlib,subprocess,importlib.util,sys,re
here=pathlib.Path(__file__).resolve().parent
root=here.parents[2]
old=root/'sources/history-expansion/research/2020-2024-legislative-legal-crosswalk'
s=importlib.util.spec_from_file_location('v',old/'verify.py');v=importlib.util.module_from_spec(s);s.loader.exec_module(v)
p=json.loads((old/'evidence.json').read_text()); q=json.loads((here/'review.json').read_text());d=pathlib.Path(sys.argv[1])
for y,name in [('2020','2020.pdf'),('2024','2024-cec.pdf')]:
 b=(d/name).read_bytes();expected=q['verifiedSources'][y]['sha256']if y=='2020'else q['verifiedSources'][y]['officialAlternative']['sha256']
 assert hashlib.sha256(b).hexdigest()==expected
 rows=v.parse(subprocess.check_output(['pdftotext','-layout',str(d/name),'-'],text=True));assert len(rows)==73
 formal=json.loads((root/f'assets/history-legislative-{y}.json').read_text())['contests'];ids={r['contest_id']:r for r in formal if r['electorate']=='regional'};assert len(ids)==73
 for r in p['regional']:
  assert rows[(r['county_original'],r['district'])]['scope']==r['sources'][y]['scope']
  assert ids[r['canonicalContestIds'][y]]['seats']==1
for y,name in [('minutes','minutes.pdf'),('city','city.pdf')]:
 assert hashlib.sha256((d/name).read_bytes()).hexdigest()==q['verifiedSources'][y]['sha256']
maps=json.loads((root/'assets/map-legislative.json').read_text())['legislative']
assert len(maps)==73
m={(r['county'],r['number']):r['scope'] for r in maps}
js=(root/'history-legislative.js').read_text()
overrides=json.loads(re.search(r'const TAOYUAN_2020_SCOPE=Object.freeze\((\{.*?\})\);',js).group(1))
assert set(overrides)=={'1','3','4'}
conv=q['runtime']['conversion']
def norm(s):return ''.join(conv.get(c,c)for c in s.replace('。',''))
for r in p['regional']:
 k=(r['county'],r['district'])
 for y in ['2020','2024']:
  displayed=overrides.get(str(r['district']),m[k]) if y=='2020' and r['county']=='桃园市' else m[k]
  assert norm(r['sources'][y]['scope'])==displayed.replace('。',''),(y,k)
print('146 exact text scopes and 146 formal contest IDs and seats, independent government sources; no geometry, vote, or closure inferred')
