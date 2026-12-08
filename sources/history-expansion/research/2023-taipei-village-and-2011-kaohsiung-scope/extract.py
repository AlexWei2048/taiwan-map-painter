#!/usr/bin/env python3
"""Pull and reconcile official result/scope tables. Run from repository root."""
import csv
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

BASE = 'https://web.cec.gov.tw/api/file/'
FILES = {
    'taipei_villages': '18f5a2a2-8cda-4785-8606-699b4f9bf117',
    'taipei_gazette': 'ef3d577e-7cf5-497f-afa4-d88488c1524b',
    'kaohsiung_electorate': '02376b52-e8ed-456b-bb18-6aac4f68ac5b',
    'kaohsiung_stations': '441811e8-6284-4bc9-9280-5f8d6b95be42',
}
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
cache = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(tempfile.mkdtemp())
OUT.mkdir(parents=True, exist_ok=True)
paths = {}
sources = {}
for key, uid in FILES.items():
    url = BASE + uid + '.pdf'
    p = paths[key] = cache / (uid + '.pdf')
    if not p.exists():
        subprocess.run(['curl', '-fsSL', '--max-time', '35', url, '-o', p], check=True)
    sources[key] = dict(url=url, sha256=hashlib.sha256(p.read_bytes()).hexdigest())

def pdf(key, *options):
    return subprocess.check_output(['pdftotext', *options, paths[key], '-'], text=True)

def output_csv(name, columns, rows):
    with (OUT / name).open('w', newline='', encoding='utf-8') as target:
        w = csv.writer(target, lineterminator='\n')
        w.writerow(columns)
        w.writerows(rows)

tp = 'by:legislative:2023-01-08:台北市:3'
kh = 'by:legislative:2011-03-05:高雄市:4'
data = {r['id']: r for r in json.loads(Path('assets/history-by-elections.json').read_text())['contests']}
old = json.loads(Path('sources/history-by-election-taipei-2023-01-08-xls-audit.json').read_text())
towns = ['中山區', '松山區']
cols = old['columns']
village_rows = []
sums = {}
town = None
pattern = re.compile(r'^\s*(\S+)\s+((?:[\d,]+\s+){10})([\d.]+)%\s*$')
for page_no, page in enumerate(pdf('taipei_villages', '-layout').split('\f'), 1):
    for line in page.splitlines():
        m = pattern.fullmatch(line)
        if not m:
            continue
        label, nums, pct = m.groups()
        a = list(map(int, nums.replace(',', '').split()))
        assert len(a) == 10 and all(x >= 0 for x in a)
        assert sum(a[:3]) == a[3] and a[3] + a[4] == a[5]
        assert a[5] + a[6] == a[7] and a[7] + a[8] == a[9]
        assert (Decimal(a[5]) * 100 / a[9]).quantize(Decimal('.01'), ROUND_HALF_UP) == Decimal(pct)
        if label in ['總計', *towns]:
            assert label not in sums
            sums[label] = a
            town = label
        else:
            assert label.endswith('里') and town in towns
            village_rows.append([tp, town, label, *a, pct, page_no])
keys = {(r[1], r[2]) for r in village_rows}
assert len(keys) == len(village_rows) == 62
assert {r['name']: r['values'] for r in old['districtRows']} == sums
for town, count in zip(towns, (42, 20)):
    rows = [r[3:13] for r in village_rows if r[1] == town]
    assert len(rows) == count and list(map(sum, zip(*rows))) == sums[town]
assert list(map(sum, zip(*(sums[t] for t in towns)))) == sums['總計']
for key,r in [('總計', data[tp]), *((t['name'], t) for t in data[tp]['town_results'])]:
    assert [c['votes'] for c in sorted(r['candidates'], key=lambda c:c['number'])] == sums[key][:3]
    assert all(r['turnout'][col] == sums[key][cols.index(col)] for col in ('valid','invalid','ballots','issuedNotCast','electorate'))

# Gazette p.2 has three physical columns. Village and station number are
# vertically centred in their row, even when the adjacent address wraps.
def word(w):
    x0,y0,x1,y1 = (float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))
    return w.text or '', (x0+x1)/2, (y0+y1)/2
words = [word(w) for w in ET.fromstring(pdf('taipei_gazette','-f','2','-l','2','-bbox')).iter('{http://www.w3.org/1999/xhtml}word')]
stations = []
for start,end,sx,vx in ((1,78,114,486),(79,156,587,959),(157,233,1061,1433)):
    for n in range(start,end+1):
        ys = [y for t,x,y in words if t == str(n) and abs(sx-x)<14 and 210<y<2140]
        assert len(ys) == 1, (n,ys)
        matches = [t for t,x,y in words if abs(vx-x)<43 and abs(ys[0]-y)<4 and re.fullmatch(r'[\u3400-\u9fff]{2,5}里',t)]
        assert len(matches) == 1, (n,matches)
        stations.append([tp, f'{n:03d}', towns[n>=150], matches[0], 2])
assert {(r[2], r[3]) for r in stations} == keys
assert Counter(r[2] for r in stations) == Counter(dict(zip(towns,[149,84])))

ktext = pdf('kaohsiung_electorate','-layout')
ktext = '\n'.join(line for line in ktext.splitlines() if line.strip() not in {'裝','訂','線'})
assert '1003250012' in ktext
ktowns = ['仁武區','鳥松區','大寮區','林園區']
kcore = {r['name']:r['turnout']['electorate'] for r in data[kh]['town_results']}
kshort = []
for town,n,a,b in re.findall(r'(\S+區)\s+(\d+)\s+(\d{4})-(\d{4})',pdf('kaohsiung_stations','-f','1','-l','1','-layout')):
    assert town in ktowns and int(b)-int(a)+1 == int(n)
    m = re.search(r'\s*'.join(town)+r'\s*([\d,]+)\s*人',ktext)
    assert m, (town,ktext)
    registered = int(m[1].replace(',',''))
    assert registered == kcore[town]
    kshort.append([kh,town,registered,int(n),a,b,1,1])
assert [r[1] for r in kshort] == ktowns
assert [i for r in kshort for i in range(int(r[4]),int(r[5])+1)] == list(range(1,205))
assert sum(r[2] for r in kshort) == data[kh]['turnout']['electorate'] == 228805

output_csv('taipei-village-results.csv',['contestId','townSource','villageSource',*cols,'turnoutPctSource','pdfPage'],village_rows)
output_csv('taipei-station-scope.csv',['contestId','station','townSource','villageSource','pdfPage'],stations)
output_csv('kaohsiung-scope-registry.csv',['contestId','townSource','electorate','stationsAnnounced','firstStation','lastStation','registryPdfPage','scopePdfPage'],kshort)
(OUT/'evidence.json').write_text(json.dumps({
 'schemaVersion':1,'checkedAt':'2026-12-07','sources':sources,
 'contests':[{'id':tp,'villageRows':62,'stationScopeRows':233,'stationVoteRows':0,'archiveSummaryCountFieldsMatched':30,'existingCoreCountFieldsMatched':24,'legalVotersScopeNote':'中山區42里；松山區限這屆選區20里。投票所名錄不等於逐所票表。','candidateOrder':old['candidateOrder']},
 {'id':kh,'notice':'高市選二字第1003250012號','registryAreas':4,'registeredTotal':228805,'stationScopeCount':204,'stationVoteRows':0,'openQuestion':'性別實際投票合計77,731，開票票數77,730；尚無發出票或已領未投原件足以裁定。'}]
}, ensure_ascii=False, indent=2)+'\n')
