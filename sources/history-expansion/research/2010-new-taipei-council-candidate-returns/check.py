"""Reproduce and verify New Taipei's 2010 municipal council candidate returns."""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SOURCE = 'https://web.cec.gov.tw/api/file/0ce479b1-ba14-474e-8329-d5bd05e732a2.pdf'
SHA = '527bbfd5e8c1c957a83438caee4e28dc3ee52a47770fc9c3fa6862a88a8f9e06'
# Visually transcribed from the rendered PDF, not inferred from production.
GLYPHS = {(2, 4): ('何淑\ue779', '何淑峯'),
          (2, 16): ('許主\ue779', '許主峯'),
          (3, 5): ('陳\ue264能', '陳啟能')}
ROW = re.compile(r'(\d+)\s+(\d+)\s+([^0-9()]+?)\s*\(\s*([男女])\s*\)\s*(.*?)\s*([\d,]+)\s*$')
DISTRICT = re.compile(r'第(\d+)選舉區(\(平原\)|\(山原\))?(\d+)名(?:\(其中應有婦女當選(\d+)名\))?')


def extract(pdf):
    assert sha256(pdf.read_bytes()).hexdigest() == SHA
    body = subprocess.check_output(['pdftotext', '-f', '2', '-l', '7', '-layout', str(pdf), '-'], text=True)
    result = dict(source=dict(url=SOURCE, sha256=SHA, form='市表1-2', election_date='2010-11-27',
                              printed_at='2010-11-28 00:56:38'), districts=[], candidates=[])
    d = None
    for page, block in enumerate(body.split('\f'), 2):
        for line in block.splitlines():
            m = ROW.search(line)
            if not m:
                continue
            prefix = ''.join(line[:m.start()].split())
            label = DISTRICT.search(prefix)
            if label:
                dst, category, seats, women = label.groups()
                d = int(dst)
                result['districts'].append(dict(district=d, pdf_page=page, category_printed=category,
                                                 seats=int(seats), women_reserved_printed=int(women) if women else None))
            rank, number, name, gender, party, votes = m.groups()
            name = ''.join(name.split())
            alt = GLYPHS.get((d, int(number)))
            if alt:
                assert name == alt[0]
            result['candidates'].append(dict(district=d, ballot_number=int(number), pdf_page=page,
                rank_printed=int(rank), name_pdf_text=name, name_official=alt[1] if alt else name,
                gender=gender, nomination_printed=''.join(party.split()) or None,
                votes=int(votes.replace(',', '')), elected_mark='◎' if '◎' in prefix else None))
    return result


def verify(bundle):
    history = json.loads((ROOT/'assets/history-local-2010.json').read_text())
    contests = {r['district_number']:r for r in history['contests']
                if r['election_id']=='2010-council' and r['county_id']=='新北市'}
    ids = {r['contest_id']:d for d,r in contests.items()}
    candidates = {(ids[r['contest_id']],int(r['ballot_number'])):r for r in history['candidacies'] if r['contest_id'] in ids}
    quotas = json.loads((ROOT/'assets/history-local-council-supplement.json').read_text())['years']['2010']['quotas']
    groups = defaultdict(list)
    seen, glyphs = set(), {}
    for r in bundle['candidates']:
        d, n = k = r['district'],r['ballot_number']
        assert k not in seen and 2 <= r['pdf_page'] <= 7
        seen.add(k)
        c = candidates[k]
        assert r['name_official'] == c['candidate_name_official'], (r,c)
        if r['name_pdf_text'] != r['name_official']:
            glyphs[k] = (r['name_pdf_text'], r['name_official'])
        assert (r['gender'],r['votes'],bool(r['elected_mark'])) == (c['gender'],c['votes'],c['elected_official']), (r,c)
        assert (r['nomination_printed'] or '無黨籍及未經政黨推薦') == c['party_name_official'], (r,c)
        groups[d].append(r)
    assert len(seen)==142 and seen==set(candidates) and glyphs==GLYPHS
    assert sum(bool(r['nomination_printed']) for r in bundle['candidates'])==90
    assert [r['district'] for r in bundle['districts']] == list(range(1,13))
    for r in bundle['districts']:
        d = r['district']
        c, group = contests[d],groups[d]
        assert r['seats']==c['seats']==sum(bool(x['elected_mark']) for x in group)
        assert (r['women_reserved_printed'] or 0)==quotas[c['contest_id']]
        assert c['valid_votes']==sum(x['votes'] for x in group)
        assert [x['rank_printed'] for x in group]==list(range(1,len(group)+1))
        assert all(r['votes'] >= s['votes'] for r,s in zip(group,group[1:]))
    assert sum(r['seats'] for r in bundle['districts'])==66
    assert sum((r['women_reserved_printed'] or 0) for r in bundle['districts'])==12
    print('142 candidates (66 elected, 76 nonwinners), 90 printed nominations, 12 vote sums/seat/quotas, 3 rendered name glyphs: matched')


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--original',type=Path)
    p.add_argument('--build',action='store_true')
    a = p.parse_args()
    path = HERE/'evidence.json'
    if a.build:
        data = extract(a.original)
        verify(data)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    else:
        data = json.loads(path.read_text())
        if a.original:
            assert extract(a.original)==data
        verify(data)
