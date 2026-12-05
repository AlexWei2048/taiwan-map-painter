"""Rebuild 1989 Taipei County mayor returns from the checked image transcription."""
import argparse
import hashlib
import json
from pathlib import Path

PDF_ROOT = 'https://web.cec.gov.tw/api/file/'
INDEX = 'https://web.cec.gov.tw/tpcec/article/'
SOURCES = {
    'town_returns': ('f5b7b1c1-cf33-42ad-b21b-de1b535caf15', 'f16565871911b6609656f7682e9a0350436b551d66f401844027a37c4b02e4b3', 16543, 2, 454),
    'profile_page1': ('d479dbda-b19f-4231-86e7-bc91b8f769ff', '6b016740e80f8001b7af230e7579ed7600148a80c07657ecd4257f804f8b2fd2', 16541, 1, 437),
    'profile_page2': ('f5b7b1c1-cf33-42ad-b21b-de1b535caf15', 'f16565871911b6609656f7682e9a0350436b551d66f401844027a37c4b02e4b3', 16543, 1, 438),
    'provincial_winner': ('6eec22c6-99c4-482b-94b5-7ee51e52cd41', '992d741ed229789225bd34a0a953533d88f28658e05b1317810725e03432fca8', 16539, 1, 411),
}
TOWNS = (
    '板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 '
    '五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'
).split()
NAMES = '陳進炮 王精明 卓定俊 李錫錕 李華京 尤清'.split()
EXPECTED = (10889, 6806, 6842, 622248, 11323, 626333, 1284441, 35508, 1319949, 46, 1771296)


def profile(valid, invalid, cast, uncast, eligible):
    return dict(registered_voters=eligible, ballots_cast=cast, valid_votes=valid,
                invalid_votes=invalid, received_not_cast=uncast)


def build(pdf_dir, transcript):
    original = {}
    for label, (uid, checksum, catalog, page, printed) in SOURCES.items():
        name = uid + '.pdf'
        if hashlib.sha256((pdf_dir / name).read_bytes()).hexdigest() != checksum:
            raise ValueError('Unexpected PDF: ' + name)
        original[label] = dict(catalog=INDEX + str(catalog), url=PDF_ROOT + name, sha256=checksum,
                               pdf_page=page, printed_page=printed)
    towns = []
    inputs = []
    for i, line in enumerate(transcript.read_text(encoding='utf-8').splitlines()):
        name, *digits = line.split()
        votes1, votes2, votes3, votes4, votes5, votes6, valid, invalid, cast, uncast, eligible = map(int, digits)
        row = tuple(map(int, digits))
        if (name != TOWNS[i] or min(row) < 0 or sum(row[:6]) != valid or valid + invalid != cast
                or cast + uncast > eligible):
            raise ValueError('Mismatch in township: ' + name)
        inputs.append(row)
        towns.append(dict(name=name, votes=[votes1, votes2, votes3, votes4, votes5, votes6],
                          profiles_page=437 if i < 14 else 438, statistics=profile(valid, invalid, cast, uncast, eligible)))
    if len(towns) != len(TOWNS) or tuple(map(sum, zip(*inputs))) != EXPECTED:
        raise ValueError('County printed totals do not match township rows')
    return dict(schema_version=1, date='1989-12-02', county='臺北縣', nature='regular', office='mayor',
                sources=original, county_statistics=profile(*EXPECTED[6:]),
                candidates=[dict(number=n+1, name=name, votes=EXPECTED[n], elected=n==5) for n,name in enumerate(NAMES)],
                published_turnout_percent='74.52', towns=towns)


if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--pdf-dir', type=Path, required=True)
    p.add_argument('--transcript', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    a=p.parse_args()
    a.output.write_text(json.dumps(build(a.pdf_dir,a.transcript),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
