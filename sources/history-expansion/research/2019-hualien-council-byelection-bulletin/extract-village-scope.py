"""Replay exact village/neighborhood clauses on official Hualien 2019 D8 bulletin page 2."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import fitz

HERE = Path(__file__).resolve().parent
COLS = [
    ([94, 237, 356, 803, 892], [542,609,653,720,765,809,855,900,944,989,1034,1079,1124,1169,1214]),
    ([909,1051,1170,1616,1707], [542,588,632,677,722,768,812,857,902,948,992,1037,1082,1126,1192]),
]

def extract(pdf):
    old = json.loads((HERE / 'evidence.json').read_text())
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == old['source']['sha256']
    with fitz.open(pdf) as doc:
        assert len(doc) == 2
        page = doc[1]
        ratio = page.rect.width / 1800
        prior = {r['precinct']: r for r in old['new_precinct_geography']}
        rows = []
        for side, (xs, ys) in enumerate(COLS):
            for i, (top, bottom) in enumerate(zip(ys, ys[1:])):
                def cell(col):
                    box = fitz.Rect(*(a*ratio for a in (xs[col], top, xs[col+1], bottom)))
                    return re.sub(r'\s+', '', page.get_text(clip=box, sort=True))
                station = f'{1 + i + side * 14:04d}'
                assert cell(0) == '花蓮縣'+prior[station]['town_source_name']+'第'+station+'投開票所', (station,cell(0))
                villages = cell(2).split('、')
                assert len(set(villages)) == len(villages) and all(re.fullmatch(r'[\u3400-\u9fff]{2,4}[村里]', v) for v in villages), (station, villages)
                printed = cell(3)
                assert printed in ('全村','全里') or (len(villages)==1 and re.fullmatch(r'\d+-\d+', printed)), (station,printed)
                if printed in ('全村','全里'):
                    assert all(v.endswith(printed[-1]) for v in villages)
                    ranges = None
                else:
                    a, b = map(int, printed.split('-'))
                    assert 0 < a <= b
                    ranges = list(range(a,b+1))
                rows.append(dict(station=station,townPrinted=prior[station]['town_source_name'],
                    villagesPrinted=villages,neighborhoodClausePrinted=printed,
                    neighborhoods=ranges,scopeType='multi-village' if len(villages)>1 else 'single-village'))
    all_villages = {(r['townPrinted'],v) for r in rows for v in r['villagesPrinted']}
    by_village = {}
    for r in rows:
        for v in r['villagesPrinted']:
            k=r['townPrinted'],v
            if r['neighborhoods'] is None:
                assert k not in by_village
                by_village[k] = None
            else:
                earlier=by_village.setdefault(k,set())
                assert earlier is not None and not earlier.intersection(r['neighborhoods'])
                earlier.update(r['neighborhoods'])
    assert all(x is None or x==set(range(1,max(x)+1)) for x in by_village.values())
    assert len(rows) == 28 and len(all_villages) == len(by_village) == 94
    assert sum(len(r["villagesPrinted"]) for r in rows) == 103
    assert Counter(r["scopeType"] for r in rows) == {"single-village": 18, "multi-village": 10}
    return dict(schemaVersion=1, contestId=old['contest_id'], electorate='mountain',
                source=dict(url=old['source']['url'],sha256=old['source']['sha256'],pdfPage=2,
                  table='第八選舉區缺額補選投（開）票所設置地點一覽表', printedColumns=['投開票所編號','所屬村里','所屬鄰別']),
                kind='polling-jurisdiction-evidence-only',
                scopeCounts=dict(stations=len(rows),distinctTownVillageLabels=len(all_villages),stationVillageLinks=sum(len(r['villagesPrinted']) for r in rows),stationKinds=dict(Counter(r['scopeType'] for r in rows))),
                limitations=['No precinct or village vote counts','Do not allocate votes from a multi-village station','Not historical geometry or official village codes'],rows=rows)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('pdf', type=Path)
    p.add_argument('--out', type=Path)
    a=p.parse_args()
    s=json.dumps(extract(a.pdf), ensure_ascii=False, indent=2)+'\n'
    if a.out:
        a.out.write_text(s)
    else:
        assert (HERE/'polling-jurisdiction.json').read_text() == s
        print('Verified all precinct-specific village and neighborhood clauses')
if __name__=='__main__':
    main()
