"""Reproduce from main: python path/to/reconcile.py PDF_DIRECTORY [--write]."""
import collections
import csv
import hashlib
import io
import json
import pathlib
import re
import subprocess
import sys

here = pathlib.Path(__file__).resolve().parent
src = pathlib.Path(sys.argv[1])
docs = {
    1998: ('aa6de778-c883-497c-8cc9-49be8fa7f3a9', '020ad47c667329f4e9044acf7fae0f4712411684e648b403a79c004176f69e03', '87.12.05', (6, 6, 9)),
    2001: ('8c14ab03-3b23-469a-b9c4-94e67bd65960', '72c18cb78cfc640dc8dd9aa601e253eb54d0f715e2fe6d19e641ad9010b58dd9', '90.12.01', (10, 9, 12)),
}
towns = dict(zip('宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉'.split(),
                 '宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡'.split()))
classes = {'區域': 'regional', '平地原住民': 'plains', '山地原住民': 'mountain'}
candidate_re = re.compile(r'^\s*(\d+)\s+(\S+)\s+([男女])\s+(?:(\D+?)\s+)?([\d,]+)(?:\s+([是否]))?\s*$')
out_c, out_t = [], []

def output(name, header, rows):
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator='\n')
    writer.writerow(header.split())
    writer.writerows(rows)
    path = here / name
    if '--write' in sys.argv:
        path.write_text(buf.getvalue())
    else:
        assert path.read_text() == buf.getvalue(), path

for year, (uuid, digest, date, counts) in docs.items():
    path = src / (uuid + '.pdf')
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
    pdf = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True)
    assert pdf.count(date) == 3
    d = json.loads(pathlib.Path(f'assets/history-legislative-{year}.json').read_text())
    county = {(x['electorate'], x['number']): x for x in d['rows'] if x['county'] == '宜兰县' and x['level'] == 'county' and x['electorate'] != 'party'}
    dbtown = {(x['town'], x['number']): x for x in d['rows'] if x['county'] == '宜兰县' and x['level'] == 'town' and x['electorate'] == 'regional'}
    candidacies = {}
    for c in d['candidacies']:
        parts = c['contest_id'].split(':')
        if (parts[2] == 'regional' and parts[3] == '宜兰县') or parts[2] in ('plains', 'mountain'):
            k = (parts[2], c['ballot_number'])
            assert k not in candidacies
            candidacies[k] = c
    kind = None
    seen, seen_t = set(), set()
    names = {}
    article_totals, town_totals = collections.Counter(), collections.Counter()
    town_sequence = iter(towns)
    town = None
    for page, part in enumerate(pdf.split('\f'), 1):
        for line in part.splitlines():
            if m := re.search(r'\((區域|平地原住民|山地原住民)\)宜蘭縣選舉結果清冊', line):
                kind = classes[m[1]]
            if '候選人在各鄉鎮市得票數' in line:
                kind = 'town'
            if kind == 'town':
                s = line.split()
                explicit = s.pop(0) if s and s[0] in towns else None
                if s and s[0].isdigit():
                    num, name, raw = s
                    if num == '1':
                        town = next(town_sequence)
                    value = int(raw.replace(',', ''))
                    k = (towns[town], num)
                    assert k not in seen_t and name == names['regional', num]
                    seen_t.add(k)
                    town_totals[num] += value
                    out_t.append([year, town, num, name, page, value, dbtown[k]['votes']])
                if explicit:
                    assert explicit == town
            elif kind and (m := candidate_re.fullmatch(line)):
                num, name, gender, party, raw, mark = m.groups()
                k = (kind, num)
                b, c = county[k], candidacies[k]
                assert k not in seen
                seen.add(k)
                names[k] = name
                votes = int(raw.replace(',', ''))
                assert (mark is None) == (kind != 'regional')
                assert c['gender'] in (None, gender)
                if kind == 'regional':
                    assert c['elected_official'] == (mark == '是')
                    article_totals[num] = votes
                out_c.append([year, kind, num, name, c['candidate_name'], gender, c['gender'], party or '', c['party_name'], page, votes, b['votes'], mark, c['candidacy_id']])
    assert tuple(sum(x[0] == kind for x in seen) for kind in classes.values()) == counts
    assert set(county) == seen and set(dbtown) == seen_t, (set(county)^seen,set(dbtown)^seen_t)
    discrepancies = [(r[1:3], r[10], r[11]) for r in out_c if r[0] == year and r[10] != r[11]]
    town_diff = [(r[1:3], r[5], r[6]) for r in out_t if r[0] == year and r[5] != r[6]]
    print(year, 'candidates:', counts, 'county print vs main:', discrepancies,
          'town:', len(seen_t), 'town print vs main:', town_diff,
          'town sum vs county print:', {k: (town_totals[k], v) for k, v in article_totals.items() if town_totals[k] != v})
output('candidate-county-crosscheck.csv', 'year electorate ballot_number name_original name_main gender_original gender_main recommendation_original recommendation_main pdf_page county_votes_original county_votes_main regional_elected_original candidacy_id', out_c)
output('town-regional-crosscheck.csv', 'year town_original ballot_number name_original pdf_page votes_original votes_main', out_t)

assert len(out_c) == 52 and all(r[6] is None for r in out_c)
assert [(r[0], r[1], r[2], r[10], r[11]) for r in out_c if r[10] != r[11]] == [(1998, 'plains', '1', 22, 23)]
assert len(out_t) == 192 and all(r[5] == r[6] for r in out_t)
assert sum(r[12] == '是' for r in out_c) == 8
turnout = json.loads(pathlib.Path('assets/history-legislative-turnout-1998.json').read_text())
assert turnout['ballots']['plains']['county']['宜兰县'] == [695, 273, 265, 8]
p_rows = [r for r in out_c if r[0] == 1998 and r[1] == 'plains']
assert sum(r[10] for r in p_rows) == 264 and sum(r[11] for r in p_rows) == 265
rows98 = json.loads(pathlib.Path('assets/history-legislative-1998.json').read_text())['rows']
sub = [r['votes'] for r in rows98 if r['county'] == '宜兰县' and r['electorate'] == 'plains' and r['number'] == '1' and r['level'] == 'town']
assert len(sub) == 12 and sum(sub) == 23
