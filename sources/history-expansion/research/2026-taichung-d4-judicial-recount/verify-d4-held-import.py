"""Verify whether the court release includes station returns and whether opening rows leak."""
from __future__ import annotations
import collections as C
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import zipfile
import xml.etree.ElementTree as ET

root = Path(sys.argv[1])
def get(name):
    return (root / name).read_bytes()
def sha(name):
    return hashlib.sha256(get(name)).hexdigest()
def read_json(name):
    return json.loads(get(name))

court = 'court-115-61.pdf'
court_index = 'court-index.html'
archive = 'intake-csv.tar.gz'
index = '2026-council-intake.json'
public = '2026-council-regional.json'
assert sha(court)=='432984f740a4eced0e66adf154da068cd7a58ebdb0471a66d375d88d17711d19'
assert sha(archive)=='a58d230167c538b1de282874cbfecdbf24c92afecf25b103a8623e2d20dc73a7'
html = get(court_index).decode('utf-8')
block = html.partition('檔案下載')[2].partition('</ul>')[0]
links = dict(re.findall(r'href="(https://www\.judicial\.gov\.tw/tw/dl-[^"]+)" title="([^"]+)"',block))
assert len(links) == 3 and {v.rsplit('.',1)[1] for v in links.values()} == {'doc','pdf','odt'}
assert all('新聞稿' in v for v in links.values())
pdf = subprocess.check_output(['pdftotext','-layout',str(root/court),'-']).decode('utf-8').replace('\x0c',' ')
low,high = map(int, re.search(r'第\s*(\d+)\s*號至第\s*(\d+)\s*號投開票所',pdf).groups())
assert (low,high)==(428,587)
assert '已領未投票' in pdf and '空白選票' in pdf
expected = {str(n).zfill(4) for n in range(low,high+1)}
odt_status='not_obtained'
if (root/'court-115-61.odt').exists():
    with zipfile.ZipFile(io.BytesIO(get('court-115-61.odt'))) as z:
        assert z.read('mimetype')==b'application/vnd.oasis.opendocument.text'
        body=ET.fromstring(z.read('content.xml'))
    plain=''.join(body.itertext())
    assert '已領未投票' in plain and '1806' in plain
    assert not any(e.tag.endswith('}table') for e in body.iter())
    odt_status='same_announcement_no_station_table'
with tarfile.open(root/archive,'r:gz') as t:
    def rows(name):
        return list(csv.DictReader(io.TextIOWrapper(t.extractfile(name),encoding='utf-8-sig')))
    held = rows('held-d4-opening-only/station-candidate-votes.csv')
    held_stats = rows('held-d4-opening-only/station-voting-statistics.csv')
    eligible = rows('station-candidate-votes.csv')
    eligible_stats = rows('station-voting-statistics.csv')
contest='council:66000:04'
by_station=C.defaultdict(dict)
for v in held:
    assert v['county_code']=='66000' and v['district_id']==contest and v['ballot']=='regional'
    key=v['station']; assert v['candidate_id'] not in by_station[key]
    by_station[key][v['candidate_id']]=int(v['votes'])
assert len(held)==1440 and set(by_station)==expected and all(len(v)==9 for v in by_station.values())
assert len(held_stats)==len(expected) and {s['station'] for s in held_stats}==expected
for s in held_stats:
    assert s['district_id']==contest
    assert sum(by_station[s['station']].values())==int(s['valid_votes'])
    assert int(s['valid_votes'])+int(s['invalid_votes'])==int(s['ballots_cast'])
assert all(r['district_id']!=contest for r in eligible+eligible_stats)
for n in (index,public):
    assert get(n)==get('live-'+n),n
f=next(x for x in read_json(index)['files'] if x['ballot']=='regional')
assert Path(f['file']).name==public and f['sha256']==sha(public)
published=read_json(public)
assert not any(r['contestId']==contest or (r['countyCode']=='66000' and r['station'] in expected) for r in published['stations'])
proof=dict(main=sys.argv[2], courtNoticeDownloads=links, odtStatus=odt_status, courtSealedRange=[low,high],
    originalHeldRows={'candidateCells':len(held),'stationRows':len(held_stats),'statisticsFields':4*len(held_stats)},
    matchingD4InDefaultImport={'candidateCells':0,'stationRows':0},
    matchingD4InLiveRegionalPrecinct=0, candidateProductionWrites=0,
    limitations=['The court enumerates material seized, not the treatment of issued-but-uncast ballots in the published aggregate.',
        'No standalone station recount attachment linked from this announcement; no station recount candidate produced.'],
    sha256={n:sha(n) for n in (court,court_index,archive,index,public,'court-115-61.odt','court-115-61.doc') if (root/n).exists()})
print(json.dumps(proof,ensure_ascii=False,indent=2,sort_keys=True))
