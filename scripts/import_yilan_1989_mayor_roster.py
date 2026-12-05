"""Rebuild the 1989 Yilan mayor archive from the exact county election return."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

SHA = '72fa67319a01552c9ba32584641bc9b60cb79c38729f9dcfd8a2d7d36afbc832'
TOWNS = '宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉'.split()


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError('Unexpected source PDF')
    text = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True)
    roster, table = text.split('宜蘭縣第 11 屆縣長候選人在各鄉鎮市得票數一覽表', 1)
    if '宜蘭縣第 11 屆縣長選舉結果清冊' not in roster or '78.12.02' not in roster:
        raise ValueError('Wrong election')
    candidates = []
    for n, name, sex, party, votes, outcome in re.findall(
            r'^([1-3])\s+(\S+)\s+(男|女)\s+(\S+)\s+([\d,]+)\s+([是否])$', roster, re.M):
        candidates.append(dict(number=int(n), name=name, gender=sex, printed_nomination=party,
                               votes=int(votes.replace(',', '')), elected=outcome == '是'))
    if [c['number'] for c in candidates] != [1, 2, 3]:
        raise ValueError('Wrong roster')
    towns, triplet, town = [], [], None
    for page, part in enumerate(table.split('\f'), 1):
        for line in part.splitlines():
            cells = line.split()
            if cells and cells[0] in TOWNS:
                if town is not None:
                    raise ValueError('Duplicate town key')
                town = cells.pop(0)
            if not cells or cells[0] not in ('1', '2', '3'):
                continue
            n, name, votes = cells
            i = int(n) - 1
            if len(triplet) != i or name != candidates[i]['name']:
                raise ValueError('Unaligned candidate')
            triplet.append((int(votes.replace(',', '')), page))
            if len(triplet) == 3:
                if town != TOWNS[len(towns)]:
                    raise ValueError('Missing or out-of-order town')
                towns.append(dict(name=town, votes=[v for v, _ in triplet],
                                  pdf_pages=[p for _, p in triplet]))
                triplet, town = [], None
    if (triplet or len(towns) != len(TOWNS) or
            [sum(t['votes'][i] for t in towns) for i in range(3)] != [c['votes'] for c in candidates]):
        raise ValueError('Town count or totals do not reconcile')
    return dict(schema_version=1, office='mayor', nature='regular', date='1989-12-02', county='宜蘭縣',
                source=dict(catalog='https://web.cec.gov.tw/ilec/article/23615',
                            url='https://web.cec.gov.tw/api/file/77cca0a0-89b7-40a8-8503-96b0474260f9.pdf',
                            sha256=SHA, pdf_pages=[1, 2]),
                candidates=candidates, towns=towns, town_partial_statistics=dict(
                    name='羅東鎮', registered_voters=40323, ballots_cast=32204,
                    published_turnout_percent='79.87', valid_votes=None, invalid_votes=None,
                    printed_page=190, pdf_page=42, source='https://www.lotong.gov.tw/TW/'
                    '%E7%BE%85%E6%9D%B1%E9%8E%AE%E5%BF%97/04_%E7%AC%AC%E5%9B%9B%E7%AF%87'
                    '%E6%94%BF%E4%BA%8B%E7%AF%87.pdf#page=42'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.write_text(json.dumps(extract(args.input), ensure_ascii=False, indent=2) + '\n',
                           encoding='utf-8')
