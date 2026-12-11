"""Usage: python verify.py returns.pdf electorate.pdf mapping.ods assets/history-2026.json [evidence.json]."""
import collections
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

TOWNS = dict(zip('金城鎮 金寧鄉 金湖鎮 金沙鎮 烈嶼鄉 烏坵鄉'.split(),
                 '金城镇 金宁乡 金湖镇 金沙镇 烈屿乡 乌坵乡'.split()))
FIELDS = 'valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters turnout_percent'.split()
REQUIRED = ['valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters']
def pdf(path, last):
    return subprocess.check_output(['pdftotext', '-layout', '-f', '1', '-l', str(last), path, '-'], text=True).split('\f')[:last]
def fingerprint(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()
def index(items):
    result = {}
    for key, value in items:
        assert key not in result, key
        result[key] = value
    return result
def numbers(fields):
    return [int(s.replace(',', '')) for s in fields]
def read_returns(path):
    pages = pdf(path, 8)
    rx = re.compile(r'^\s*([\u3400-\u9fff]+[村里])\s+(\d{4})\s+([0-9,. ]+)\s*$')
    def extract(stat):
        for page, raw in enumerate(pages, 1):
            assert '115年11月28日' in raw and '縣表3-1' in raw
            if (page % 2 == 0) != stat:
                continue
            for line in raw.splitlines():
                match = rx.fullmatch(line)
                if match:
                    fields = match[3].split()
                    assert len(fields) == (8 if stat else 7)
                    values = numbers(fields[:-1]) + [float(fields[-1])] if stat else numbers(fields)
                    yield match[2], (match[1], page, values)
    return index(extract(False)), index(extract(True))
def read_electorate(path):
    rx = re.compile(r'^\s*('+'|'.join(TOWNS)+r')\s+(\d{4})\s+([\d,]+)\s+.*$')
    return index((m[2], (m[1], numbers([m[3]])[0], page))
                 for page, body in enumerate(pdf(path, 2), 1) for line in body.splitlines()
                 if (m := rx.fullmatch(line)))
def read_assignment(path):
    with zipfile.ZipFile(path) as source:
        doc = ET.fromstring(source.read('content.xml'))
    rx = re.compile(r'^金門縣('+'|'.join(TOWNS)+r')第(\d{4})投開票所$')
    result = []
    for rowno, row in enumerate(doc.findall('.//{*}table-row'), 1):
        cells = [' '.join(''.join(p.itertext()) for p in cell.findall('{*}p')).strip() for cell in row]
        if cells and (m := rx.fullmatch(cells[0])):
            assert cells[3] and cells[4]
            result.append((m[2], (m[1], cells[3], cells[4], rowno)))
    return index(result)
def total(rows):
    return dict(precinct_ids=[r['id'] for r in rows],
        votes_by_ballot={str(i):sum(r['votes_by_ballot'][str(i)] for r in rows) for i in range(1,8)},
        statistics={k:sum(r['statistics'][k] for r in rows) for k in FIELDS[:-1]})
def verify(ret, el, ods, main_path):
    votes, stats = read_returns(ret)
    electorate, assignment = read_electorate(el), read_assignment(ods)
    ids = [f'{i:04}' for i in range(1,102)]
    for mapping in votes, stats, electorate, assignment:
        assert list(sorted(mapping)) == ids
    precincts = []
    for id in ids:
        village, vp, counts = votes[id]
        svillage, sp, values = stats[id]
        town, reg, ep = electorate[id]
        mtown, mvillage, neighborhoods, mrow = assignment[id]
        v, inv, cast, not_cast, issued, unused, registered, pct = values
        assert town == mtown and village == svillage == mvillage, (id, village, svillage, mvillage)
        assert (sum(counts), v+inv, cast+not_cast, issued+unused, reg) == (v, cast, issued, registered, registered), id
        assert abs(100*cast/registered-pct)<0.0051, id
        precincts.append(dict(id=id, town=town, village_raw=village, neighborhoods_raw=neighborhoods,
            votes_by_ballot={str(i): n for i,n in enumerate(counts,1)}, statistics=dict(zip(FIELDS,values)),
            source_pages=dict(votes=vp,statistics=sp,registered_voters_cross_check=ep), mapping_sheet_row=mrow))
    main = json.loads(pathlib.Path(main_path).read_text())
    groups = []
    for town, normalized in TOWNS.items():
        rows = [r for r in precincts if r['town']==town]
        villages = dict.fromkeys(r['village_raw'] for r in rows)
        groups.append(dict(town=town,normalized=normalized,**total(rows),villages=[
            dict(village=v,**total([r for r in rows if r['village_raw']==v])) for v in villages]))
    county = total(precincts)
    candidates = []
    mains = [r for r in main['rows'] if r['type']=='mayor' and r['county']=='金门县']
    assert len(mains)==49
    assert len({(r['level'],r['town'],r['number']) for r in mains}) == 49
    for r in mains:
        group = county if r['level']=='county' else next(g for g in groups if g['normalized']==r['town'])
        assert group['votes_by_ballot'][r['number']]==r['votes']
        if r['level']=='county':
            candidates.append(dict(ballot=r['number'], name=r['name'], candidateId=r['candidateId'], votes=r['votes']))
    candidates.sort(key=lambda r:int(r['ballot']))
    contest, = [r for r in main['contests'] if r['contest_id']=='mayor:09020']
    profiles = {r['town']:r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='金门县'}
    assert len(profiles)==6
    for group, expected in [(county, contest)] + [(g, profiles[g['normalized']]) for g in groups]:
        assert all(group['statistics'][k]==expected[k] for k in REQUIRED)
    assert sum(len(g['villages']) for g in groups)==37
    return dict(precincts=precincts,towns=groups,county=county,candidates=candidates)
if __name__ == '__main__':
    ret, el, ods, main = sys.argv[1:5]
    result = verify(ret, el, ods, main)
    if len(sys.argv)>5:
        expected = json.loads(pathlib.Path(sys.argv[5]).read_text())
        assert {k:expected[k] for k in result} == result
        assert [x['sha256'] for x in expected['sources']] == list(map(fingerprint,[ret,el,ods]))
        print('Verified 101 precincts, 37 village aggregates, 49 main candidate cells and 28 main turnout cells.')
    else:
        print(json.dumps(result,ensure_ascii=False))
