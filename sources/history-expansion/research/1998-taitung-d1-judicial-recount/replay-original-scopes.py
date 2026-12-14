"""Run with raw files in cwd (see receipt URLs); writes JSON to stdout, never writes production."""
import csv
import hashlib
import html
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def plain(p):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', Path(p).read_text())).split())

key = '1998-council:台东县:regional:第1选举区'
subprocess.run(['python', str(Path(__file__).with_name('verify.py')), 'main1998.json', 'town1998.json'], check=True, stdout=__import__('sys').stderr)
main = json.loads(Path('main1998.json').read_text())
town = next(r for r in json.loads(Path('town1998.json').read_text())['contests'] if r['contest_id'] == key)
assert digest('main1998.json') == digest('live1998.json')
assert digest('town1998.json') == digest('livet.json')
expected = {int(r['ballot_number']): r for r in main['candidacies'] if r['contest_id'] == key}
cec = {}
for p in (56, 57):
    source = subprocess.check_output(['pdftotext', '-f', str(p), '-l', str(p), '-layout', 'cec.pdf', '-'], text=True)
    for m in re.finditer(r'^\s*臺東縣第一選區\s+(\S+)\s+(\d+)\s+([MF])\s+(\d+)\s+(.+?)\s+(\d+)\s*$', source, re.M):
        name, ballot, gender, birth, party, votes = m.groups()
        ballot = int(ballot)
        assert ballot not in cec
        cec[ballot] = dict(name=name, votes=int(votes), gender=gender, birth=int(birth), printedParty=party, page=p)
assert cec[25]['page'] == 57 and set(cec) == set(expected) and len(cec) == 26
assert digest('cec.pdf') == '7985ae01261e9cc43e41b83e7cb42f9175453099adb10181d564654b226c86df'
tvs = {}
for r in csv.DictReader(Path('tv.csv').open(encoding='utf-8-sig', newline='')):
    if r['選區'] != '臺東縣第1選區':
        continue
    k = int(r['號次']), r['鄉鎮市區']
    assert k not in tvs
    tvs[k] = int(r['得票數'])
assert digest('tv.csv') == town['source_sha256']
assert tvs == {(int(r['ballot_number']), r['town_official']):r['votes'] for r in town['rows']}
roll = Counter()
for (n, t), v in tvs.items():
    roll[n] += v
assert len(tvs) == 78 and set(roll) == set(cec)
differences = []
for n, official in sorted(cec.items()):
    a = expected[n]
    assert a['votes'] == official['votes'] == roll[n], (n, a['votes'], official['votes'], roll[n])
    if a['candidate_name_official'] != official['name']:
        differences.append({'ballot':n, 'field':'name', 'main':a['candidate_name_official'], 'cecPrinted':official['name']})
scope = plain('nccu-d.html')
assert re.search(r'臺東縣第一選區 97495 67219 26 21 5 10 6 4 45635 44828 807', scope)
t = plain('nccu-c.html')
nc = {}
for name in ('臺東市','綠島鄉','蘭嶼鄉'):
    m = re.search('臺東縣第一選區'+name+r' (\d+) (\d+) (\d+) (\d+|--)',t)
    assert m, name
    r,b,v,i = m.groups()
    assert int(b)-int(v) == (int(i) if i != '--' else 0)
    assert sum(x for (_, town_id), x in tvs.items() if town_id == name) == int(v)
    nc[name] = [int(r),int(b),int(v),i if i=='--' else int(i)]
assert [sum(r[i] if r[i]!='--' else 0 for r in nc.values()) for i in range(4)] == [67219,45635,44828,807]
for p in ('trial.html','appeal.html'):
    h = Path(p).read_text()
    assert '1891+1-1=1891' in h and '1893-1+2=1894' in h
print(json.dumps({
    'state':'evidence-only/no-production-candidate',
    'baseline':'78c81dac032e9ca11d89b8e4930c516eb1d23344',
    'contestId':key,'taskId':None,
    'duplicatePRs':{'canonicalReview':439,'overlap':662},
    'sourceFiles':{p:digest(p) for p in ('cec.pdf','tv.csv','nccu-d.html','nccu-c.html','trial.html','appeal.html','main1998.json','town1998.json','live1998.json','livet.json')},
    'primaryEvidence':{
      'cec':{'url':'https://web.cec.gov.tw/api/file/342466dd-a783-4d92-af41-34a71191191a.pdf#page=56','status':'record','locators':'physical pages 56–57; 25 on p.57'},
      'taiwanVotes':{'url':town['source_url'],'status':'record','locators':'臺東縣第1選區; 78 town-by-ballot rows; not an independent administrative recount'},
      'nccu':{'status':'record','districtStatistics':'https://vote.nccu.edu.tw/cec/vote4211.asp?pass1=O9AA%408%3E%3A9%3C888888','townStatistics':'https://vote.nccu.edu.tw/cec/vote21.asp?pass1=O9AA%40I%3E%3A9%3C898888','candidateField':'unchecked','locators':'臺東縣第一選區 and its three town rows'}
    },
    'judgmentMirrorUrls': ['https://lawplayer.com/valuable-judgment/646b40b3c3e2a9cc78b3583c','https://lawplayer.com/valuable-judgment/646b3ba1c3e2a9cc78b2dd17'],
    'namesWithDifferentGlyphs':differences,
    'originalCount':{'officialCandidateTotal':26,'townCandidateCells':78,'nccuDistrictStatistics':[67219,45635,44828,807],'nccuPrintedTownStatistics':nc},
    'cecCandidates':cec,
    'reuseRules':'Do not reimport matching values. 蘭嶼無效票原印 --；0僅用作局部差算對帳。Court findings cover selected stations, not all ballots; no reissued official tally located and no authority to replace results. Recount hashes are of mirrors, not signed court originals.',
},ensure_ascii=False,indent=2,sort_keys=True))
