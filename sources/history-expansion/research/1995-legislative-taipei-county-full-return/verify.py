from collections import Counter
import argparse
import csv
import hashlib
import html
import json
import re
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('--source-dir', type=Path)
a = p.parse_args()
here = Path(__file__).resolve().parent
root = here.parents[3]
read = lambda path: json.loads(path.read_text())
s = read(here / 'sources.json')
db = read(root / 'assets/history-legislative-1995.json')
patch = json.loads(re.search(r'const data=(.*?);\s*[\r\n]', (root/'assets/history-legislative-candidates.js').read_text(),re.S).group(1))['1995']['candidates']
official = {int(c['ballot_number']):c for c in db['candidacies'] if c['contest_id']==s['contestId']}
matches = list(csv.DictReader((here/'county-return.csv').open()))
assert len(matches)==len(official)==50
assert [int(r['ballot_number']) for r in matches]==list(range(1,51))
parties = {'':'无党籍','新黨':'新党','中國國民黨':'中国国民党','民主進步黨':'民主进步党'}
assert Counter(r['scope'] for r in matches)=={'same_compilation_overlap_prior_winner_evidence':17,'new_nonwinner_primary_return':33}
assert sum(1 for r in matches if not r['raw_party_recommendation'])==s['rollMetrics']['rawBlankRecommendations']
for r in matches:
    c = official[int(r['ballot_number'])]
    assert (int(r['raw_votes']),r['raw_elected']=='是',r['site_name'],r['raw_gender'],parties[r['raw_party_recommendation']])==(c['votes'],c['elected_official'],c['candidate_name'],c['gender'] or patch[c['candidacy_id']][0],c['party_name']),r
    assert int(r['printed_page'])==int(r['pdf_page'])+343
expected = next(x for x in db['contests'] if x['contest_id']==s['contestId'])
assert sum(int(r['raw_votes']) for r in matches)==expected['valid_votes']==s['rollMetrics']['votes']
assert sum(r['raw_elected']=='是' for r in matches)==17
if a.source_dir:
    for f in s['sources']:
        assert hashlib.sha256((a.source_dir/f['file']).read_bytes()).hexdigest()==f['sha256'],f['file']
    clean=lambda x:html.unescape(re.sub(r'<[^>]*>','',x)).strip()
    found={}
    for rr in re.split(r'<tr\b[^>]*>',(a.source_dir/'nccu95.html').read_text(),flags=re.I)[1:]:
        c=[clean(x) for x in re.split(r'<td\b[^>]*>',rr,flags=re.I)[1:]]
        if len(c)==10 and c[0]=='臺北縣' and c[2].isdigit():
            found[int(c[2])]=c
    assert set(found)==set(official)
    variants={x['ballotNumber']:x for x in s['nameFindings']}
    for r in matches:
        num=int(r['ballot_number'])
        c = found[num]
        assert (c[6],c[8],c[3],'' if c[5]=='無黨籍及未經政黨推薦' else c[5])==(r['raw_votes'],'Y' if r['raw_elected']=='是' else 'N','F' if r['raw_gender']=='女' else 'M',r['raw_party_recommendation']),r
        assert ''.join(c[1].split())==variants.get(num,{}).get('nccu',r['raw_name'])
print('50 candidate results including 33 new nonwinner primary rows; 1,414,946 valid votes; 17 elected; exact signature check available on all sources.')
