"""Check archival transcript against the repository and optionally the same-election NCCU tables."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import html
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--source-dir', type=Path)
args = parser.parse_args()
here = Path(__file__).resolve().parent
root = here.parents[3]
source = json.loads((here / 'sources.json').read_text())
data = json.loads((root / 'assets/history-legislative-1998.json').read_text())
patch = json.loads(re.search(r'const data=(.*?);\s*[\r\n]', (root / 'assets/history-legislative-candidates.js').read_text(), re.S).group(1))['1998']['candidates']
rows = list(csv.DictReader((here / 'returns.csv').open()))
assert Counter(r['electorate'] for r in rows) == {'regional':67, 'plains':6, 'mountain':9}
county = {(r['electorate'], int(r['number'])):r for r in data['rows'] if r['level']=='county' and r['county']=='台北县' and r['electorate'] in ('plains','mountain')}
regional = {(int(r['contest_id'][-3]), int(r['ballot_number'])):r for r in data['candidacies'] if r['contest_id'].startswith('legislative:1998:regional:台北县:')}
national = {(r['contest_id'].split(':')[2],int(r['ballot_number'])):r for r in data['candidacies'] if r['contest_id'].split(':')[2] in ('plains','mountain')}
party = {'':'无党籍','中國國民黨':'中国国民党','民主進步黨':'民主进步党','新國家連線':'新国家连线','新黨':'新党','全國民主非政黨聯盟':'全国民主非政党联盟','民主聯盟':'民主联盟','建國黨':'建国党','中國青年黨':'中国青年党','中國臺灣原住民黨':'中国台湾原住民党'}
votes = defaultdict(int)
seen = set()
for r in rows:
    e, n, v = r['electorate'],int(r['ballot_number']),int(r['source_votes'])
    k = e,r['district_number'],n
    assert k not in seen, k
    seen.add(k)
    votes[(e,r['district_number'])] += v
    if e == 'regional':
        c = ctr = regional[(int(r['district_number']),n)]
        assert (r['source_elected_mark']=='是') == c['elected_official'], k
    else:
        c, ctr = county[(e,n)], national[(e,n)]
        assert r['source_elected_mark']=='', k  # local ballot subtotal, not national result
    assert v == c['votes'], (k,v,c['votes'])
    assert (c.get('candidate_name') or c['name']) == r['site_name'], k
    assert (c.get('party_name') or c['party']) == r['site_party'] == party[r['source_party_raw']], k
    assert (ctr['gender'] or patch[ctr['candidacy_id']][0]) == r['source_gender'], k
    assert int(r['printed_page'])==int(r['pdf_page'])+297, k
assert sum(r['source_elected_mark']=='是' for r in rows)==27
assert len(regional)==67 and len(county)==15
assert sum(v for (e,_),v in votes.items() if e=='regional')==1391092
assert sum(r['source_gender']=='女' for r in rows)==8
for c in data['contests']:
    if c['contest_id'].startswith('legislative:1998:regional:台北县:'):
        assert c['valid_votes']==votes['regional',c['district_name'][-3]]

h = [r for r in data['candidacies'] if r['contest_id']=='legislative:1998:regional:新竹市:新竹市选举区']
assert sorted(int(r['ballot_number']) for r in h)==[1,2,4,5,6,7,8]
assert sum(r['votes'] for r in h)==120844
assert sum(r['elected_official'] for r in h)==3
for n in ('黄建源','高成炎','简吉元','李庆安'):
    claim=next(x for x in source['specificFindings'] if x['name']==n)
    actual=next(x for x in data['candidacies'] if x['candidate_name']==n and x['contest_id']==claim['contestId'])
    assert [int(actual['ballot_number']),actual['votes'],actual['elected_official']]==[claim['number'],claim['votes'],claim['electedInitially']], n

if args.source_dir:
    for s in source['sources']:
        assert hashlib.sha256((args.source_dir/s['file']).read_bytes()).hexdigest()==s['sha256'],s['file']
    def plain(x): return html.unescape(re.sub(r'<[^>]*>','',x)).strip()
    nccu = {}
    for r in re.split(r'<tr\b[^>]*>',(args.source_dir/'nccu98regional.html').read_text(),flags=re.I)[1:]:
        cells=[plain(c) for c in re.split(r'<td\b[^>]*>',r,flags=re.I)[1:]]
        if len(cells)==10 and cells[2].isdigit():
            nccu[cells[0],int(cells[2])]=(cells[1],cells[3],cells[5],int(cells[6]),cells[8])
    for r in rows:
        if r['electorate']!='regional':continue
        district='臺北縣第'+'一二三'[int(r['district_number'])-1]+'選區'
        name,sex,rec,v,elected=nccu[district,int(r['ballot_number'])]
        assert ''.join(name.split())==r['source_name_raw']
        assert ('' if rec=='無黨籍及未經政黨推薦' else rec)==r['source_party_raw']
        assert (v,elected,sex)==(int(r['source_votes']),'Y' if r['source_elected_mark'] else 'N','F' if r['source_gender']=='女' else 'M')
    assert nccu['臺北市第二選區',29][2]=='綠色本土清新黨'
    assert nccu['臺北市第二選區',26][2]=='國家民主黨'
    assert nccu['臺北縣第二選區',25][2]=='中國青年黨'
    assert sum(1 for area,n in nccu if area.startswith('新竹市'))==7
    assert not any(n==3 for area,n in nccu if area.startswith('新竹市'))

print('67 district candidates / 27 initial winners; 15 minority county vote cells; all printed sex/party fields and votes reconciled; Hsinchu #3 correctly excluded.')
