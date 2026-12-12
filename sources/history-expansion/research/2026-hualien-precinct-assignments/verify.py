"""Reproduce research JSON from original Hualien notices; requires pdfplumber."""
import collections
import hashlib
import json
import re
import sys
from pathlib import Path

import pdfplumber

SOURCES = {
    'local': ('c842d6f6-3624-4d51-9935-d5cde9e36da5', '9c3b2a69c30922bdda8d738fb94e3a59ffb100255ca71060b148a2f63fa28e6e'),
    'referendum_context': ('e2262925-0862-494c-b9f2-dd04091fca59', '94a393a50a9db36e8a901db2fcc616afec2f70dcc1317d41d71d65ee3b61c125'),
}

def parse(path, kind):
    expected_cols = 7 if kind == 'local' else 5
    assert hashlib.sha256(path.read_bytes()).hexdigest() == SOURCES[kind][1]
    rows = []
    town = None
    with pdfplumber.open(path) as pdf:
        for page, pg in enumerate(pdf.pages[1:], 2):
            for table in pg.extract_tables():
                for cells in table:
                    assert len(cells) == expected_cols, (page, cells)
                    num, name, addr, village, neighborhood, *other = cells
                    if num and re.fullmatch(r'[0-9]{4}', num):
                        assert town and name and addr and village and neighborhood, cells
                        rows.append(dict(page=page, station=num, town=town, venue=name, address=addr,
                                         village=village, neighborsPrinted=neighborhood,
                                         **(dict(indigenousVillagePrinted=other[0], notePrinted=other[1]) if other else {})))
                    elif num and re.fullmatch(r'[\u3400-\u9fff]+[市鎮鄉]', num) and name is None:
                        town = num
                    elif num is None and kind == 'local':
                        assert rows[-1]['station'] in ('0247', '0323') and cells[5] in ('森榮里', '萬寧村'), cells
                        rows[-1]['indigenousVillagePrinted'] += '\n' + cells[5]
                    else:
                        assert (num or '').replace('\n', '') == '投開票所編號', cells
    assert [r['station'] for r in rows] == [f'{n:04}' for n in range(1, 345)]
    return rows

def unpack(raw):
    raw = raw.replace('\n', '').strip(',').strip()
    if raw in ('全里', '全村'):
        return None
    assert re.fullmatch(r'\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*', raw), raw
    values = []
    for expression in raw.split(','):
        nums = list(map(int, expression.split('-')))
        assert 0 < nums[0] <= nums[-1]
        values.extend(range(nums[0], nums[-1] + 1))
    assert len(set(values)) == len(values)
    return values

def build(local, refer):
    electoral = parse(local, 'local')
    referendum = parse(refer, 'referendum_context')
    index = collections.defaultdict(list)
    differences = []
    by_town = collections.Counter()
    for e, r in zip(electoral, referendum):
        assert e['station'] == r['station']
        e['neighbors'] = unpack(e['neighborsPrinted'])
        by_town[e['town']] += 1
        for n in e['neighbors'] or [None]:
            index[e['town'], e['village'], n].append(e['station'])
        e['sameDayReferendumPage'] = r['page']
        fields = {}
        for key in ('town', 'village', 'neighbors'):
            rv = unpack(r['neighborsPrinted']) if key == 'neighbors' else r[key]
            if e[key] != rv:
                fields[key] = {'local': e[key], 'referendum': rv}
        if fields:
            differences.append({'station': e['station'], 'localPage': e['page'], 'referendumPage': r['page'], 'fields': fields})
    duplicates = [dict(town=t, village=v, neighbor=n, stations=ss, status='unresolved')
                  for (t, v, n), ss in index.items() if len(ss) > 1]
    assert duplicates == [{'town':'玉里鎮','village':'泰昌里','neighbor':14,'stations':['0304','0305'],'status':'unresolved'}]
    assert all(n is None or (t,v,None) not in index for t,v,n in index)
    assert len(by_town) == 13 and len({k[:2] for k in index}) == 178
    assert sum(r['neighbors'] is None for r in electoral) == 90
    assert sum(len(r['neighbors'] or []) for r in electoral) == 2273
    notes = [r['station'] for r in electoral if r['notePrinted']]
    extras = [r['station'] for r in electoral if r['indigenousVillagePrinted'] != r['village']]
    assert notes == ['0247','0255','0269','0300','0312','0323']
    assert extras == ['0247','0323']
    return dict(schemaVersion=1, countyCode='10015', countyOfficial='花蓮縣', electionDate='2026-11-28',
                scope='as_published_local_election_precinct_assignment_not_ballot_returns_or_geometry',
                sources={k:{'url':f'https://web.cec.gov.tw/api/file/{file}.pdf','sha256':sha} for k,(file,sha) in SOURCES.items()},
                stationCounts=dict(by_town), unresolvedOverlap=duplicates, referendumScopeDifferences=differences,
                indigenousNoteStations=notes, precincts=electoral)

if __name__ == '__main__':
    local, refer, output = map(Path, sys.argv[1:4])
    data = build(local, refer)
    content = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    if output.exists():
        assert output.read_text() == content, 'Data does not reproduce byte for byte'
    else:
        output.write_text(content)
    print('PASS: 344 stations / 13 towns / 178 village labels / 90 whole units / 2,273 explicit neighborhood mentions')
    print('Referendum scope differences:', data['referendumScopeDifferences'])
    print('Unresolved overlaps:', data['unresolvedOverlap'])
    if len(sys.argv) > 4:
        baseline = json.loads(Path(sys.argv[4]).read_text())
        assert (baseline['year'], baseline['countyCode']) == (2024, '10015')
        old = {(r['townOfficial'],r['nameOfficial']) for r in baseline['units'] if r['unitType']=='village'}
        new = {(r['town'],r['village']) for r in data['precincts']}
        assert len(old) == 177 and not old-new and new-old == {('吉安鄉','吉昌村')}
        assert [r['station'] for r in data['precincts'] if (r['town'],r['village']) == ('吉安鄉','吉昌村')] == ['0151','0152']
        print('PASS: 177 exact village labels overlap 2024; only 吉安鄉/吉昌村 is new in the comparison')
