"""Parse Kinmen Table 3 and Table 8 originals; compare with main's datasets."""
import argparse
import hashlib
import json
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

ART = 'https://web.cec.gov.tw/kmec/article/66457'
API = 'https://web.cec.gov.tw/api/file/'
SOURCES = [
    (API+'dc1af90a-5caa-4352-a92e-02e00a48c932.pdf',
     '2609db6713acd64552435018b295e56d7c508cc66bd292dec16d95fa8f60dbb1'),
    (API+'5470ed34-3512-4f7d-9739-02f33b371665.pdf',
     'cb862fbee9fb61d9a773fdcac02548db64ea61e75c70e5ebfecb64f4bd663658'),
]
TOWNS = dict(zip(
    ('金城鎮','金寧鄉','烏坵鄉','金沙鎮','金湖鎮','烈嶼鄉'),
    ('金城镇','金宁乡','乌坵乡','金沙镇','金湖镇','烈屿乡'),
))
FIELDS = ['registered_voters','ballots_cast','valid_votes','invalid_votes']


def pdf(path, spec):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == spec[1]
    return subprocess.check_output(['pdftotext','-layout',str(path),'-'], text=True).split('\f')


def numbers(s):
    return [int(x.replace(',', '')) for x in s.split()]


def put(d, key, value):
    assert key not in d, key
    d[key] = value


def add_rows(rows):
    return [sum(col) for col in zip(*rows, strict=True)]


def parse3(pages):
    town_by_station, station_votes, station_stats = {}, defaultdict(dict), {}
    station_pages = defaultdict(set)
    town_votes, town_stats = defaultdict(dict), {}
    town_pages = defaultdict(set)
    current_town = {}
    for page_no, page in enumerate(pages, 1):
        reg = re.search('議會議員選舉第(\\d)選舉區', page)
        if not reg:
            continue
        district = int(reg[1])
        identifiers = [int(i) for i in re.findall(r'（(\d+)）', page)]
        stats = 'C=A+B' in page
        for line in page.splitlines():
            if town_match := re.match(r'^('+'|'.join(TOWNS)+r')\s+([\d,].*)$', line):
                town = town_match[1]
                vals = town_match[2]
                dest_votes, dest_stats = town_votes, town_stats
                key = (district, town)
                town_pages[key].add(page_no)
                if identifiers and identifiers[0] == 1:
                    current_town[district] = town
            elif station := re.match(r'^\s*\S+\s+(\d{4})\s+([\d,].*)$', line):
                key = (district, station[1])
                vals = station[2]
                dest_votes, dest_stats = station_votes, station_stats
                station_pages[key].add(page_no)
                if identifiers and identifiers[0] == 1:
                    put(town_by_station, key, current_town[district])
            else:
                continue
            nums = numbers(vals.rsplit(maxsplit=1)[0] if stats else vals)
            assert len(nums) == len(identifiers) + 7*stats, (page_no, line)
            for n, v in zip(identifiers, nums):
                put(dest_votes[key], n, v)
            if stats:
                valid, invalid, cast, not_cast, issued, unused, registered = nums[-7:]
                assert valid + invalid == cast <= registered and cast + not_cast == issued and issued + unused == registered
                put(dest_stats, key, [registered, cast, valid, invalid])
    assert set(station_votes) == set(station_stats) == set(town_by_station)
    assert set(k[1] for k in town_votes) == set(TOWNS) and set(town_votes) == set(town_stats)
    assert len(station_votes) == 101 and set(int(k[1]) for k in station_votes) == set(range(1,102))
    out = []
    for (d,t), direct in town_votes.items():
        stations = [k for k,v in town_by_station.items() if v == t and k[0] == d]
        assert direct.keys() == set(range(1,{1:19,2:11,3:4}[d]+1))
        assert all(station_votes[k].keys()==direct.keys() and sum(station_votes[k].values())==station_stats[k][2] for k in stations)
        assert {n:sum(station_votes[k][n] for k in stations) for n in direct} == direct
        assert add_rows([station_stats[k] for k in stations]) == town_stats[d,t]
        assert sum(direct.values()) == town_stats[d,t][2]
        out.append(dict(contest_id=f'council:09020:{d:02d}', town=TOWNS[t], source_town=t,
                        original_stats=dict(zip(FIELDS,town_stats[d,t])),
                        candidate_votes_by_ballot={str(k):v for k,v in direct.items()},
                        town_subtotal_pdf_pages=sorted(town_pages[d,t]),
                        precinct_pdf_pages=sorted(set().union(*(station_pages[k] for k in stations))),
                        precinct_count=len(stations), precinct_ids=sorted(k[1] for k in stations)))
    return out


def parse8(pages):
    matches = [(i,p) for i,p in enumerate(pages,1) if '115年金門縣議會議員選舉概況' in p]
    assert len(matches)==1
    pn,p = matches[0]
    out = {}
    for line in p.splitlines():
        if m := re.match(r'^\s*(?:第(0[123])選舉區|總\s+計)\s+([\d,].*)$', line):
            pop, reg, candidates, cm, cf, elected, em, ef, cast, valid, invalid, uncast = numbers(' '.join(m[2].split()[:-3]))
            assert cm+cf==candidates and em+ef==elected and valid+invalid==cast<=reg
            put(out, m[1] or 'county_total',dict(zip(FIELDS,[reg,cast,valid,invalid])))
    assert len(out)==4
    assert add_rows([list(out[x].values()) for x in ('01','02','03')])==list(out['county_total'].values())
    return pn,out


def read(path):
    return json.loads(Path(path).read_text())


def compare(towns, overview, root):
    asset = read(root/'assets/history-2026.json')
    existing, common_pages, districts = {}, {}, {}
    for row in asset['rows']:
        if row['type']=='council' and row['county']=='金门县':
            district = re.search(r'第(\d+)选举区',row['district'])[1]
            put(existing,(district,row['town'] or None,row['number']),row['votes'])
    st_dir=root/'sources/election-2026/results-staging'
    for fn in st_dir.glob('council-town-st*20261204.json'):
        for r in read(fn)['records']:
            if r['contest_id'].startswith('council:09020:'):
                for town, stats in r['towns'].items():
                    put(common_pages,(r['contest_id'],town),stats)
    for c in asset['contests']:
        if c['contest_id'].startswith('council:09020:'):
            d=c['contest_id'][-2:]
            districts[d]=[c[f] for f in FIELDS]
    assert len(existing)==117 and len(common_pages)==6 and len(districts)==3
    for t in towns:
        d=t['contest_id'][-1]
        assert {n:v for (dd,tt,n),v in existing.items() if (dd,tt)==(d,t['town'])} == t['candidate_votes_by_ballot'], (d,t['town'])
        assert common_pages[t['contest_id'],t['source_town']]==list(t['original_stats'].values())
    for d, stats in districts.items():
        selected = [t for t in towns if t['contest_id'].endswith(':'+d)]
        assert stats==list(overview[d].values())==add_rows([list(t['original_stats'].values()) for t in selected])
        dt=Counter()
        for t in selected:
            dt.update(t['candidate_votes_by_ballot'])
        assert dt=={n:v for (dd,tt,n),v in existing.items() if (dd,tt)==(str(int(d)),None)}
    return {'candidate_town_votes_identical':83,'candidate_district_votes_identical':34,'town_profiles_identical':6,'district_profiles_identical':3}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('pdf3','pdf8','repo'):
        p.add_argument(arg,type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    towns = parse3(pdf(a.pdf3,SOURCES[0]))
    pn, totals = parse8(pdf(a.pdf8,SOURCES[1]))
    result = compare(towns,totals,a.repo)
    task_rows=[r for r in read(a.repo/'reports/backfill-task-library.json')['records']
               if r['year']==2026 and r['office']=='council' and r['county']=='金门县'
               and r['field'] in ('source_verification','geography_verification')]
    assert {r['field'] for r in task_rows}=={'source_verification','geography_verification'}
    doc={'schemaVersion':1,'pollingDate':'2026-11-28','collectedDate':'2026-12-07','county':'金门县',
         'taskIds':{r['field']:r['taskId'] for r in task_rows}, 'verification':'original_local_return_corroborates_existing_values',
         'article':ART,'sources': [{'url':url,'sha256':sha,'pdfPages':pages} for (url,sha),pages in zip(SOURCES,[list(range(9,23)),[pn]])],
         'results':result,'precinctCount':101,'towns':towns,'countyAndDistricts':totals}
    if a.output:
        a.output.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
    else:
        assert doc==read(Path(__file__).with_name('evidence.json'))
    print('Verified:', result, '101 precincts; all candidate sums and four statistics close.')


if __name__=='__main__':
    main()
