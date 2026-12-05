#!/usr/bin/env python3
"""Reproduce the Taipei County council turnout archive from a checked scan transcript."""
import argparse
import hashlib
import json
from pathlib import Path

URL = 'https://web.cec.gov.tw/api/file/7e7619a2-5f58-40f1-aab7-66a7462f3c42.pdf'
SHA = '376dd5d21688e3facb29225f8181baea6925e3c245b26aca7b861b850fa26525'
FIELDS = ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes')
# Page markers; district header #, electorates/cast/valid/invalid, then
# original candidate total/M/F and winner total/M/F; town rows as printed.
TRANSCRIPT = """
@1
#0 1777087 1156535 1126306 30229 152 128 24 65 54 11
#1 304236 205282 200043 5239 28 25 3 11 10 1
板橋市 304236 205282 200043 5239
#2 224819 130548 126818 3730 16 15 1 8 7 1
中和市 224819 130548 126818 3730
#3 153280 81901 79888 2013 9 6 3 5 3 2
永和市 153280 81901 79888 2013
#4 207713 139331 135639 3692 16 13 3 7 4 3
樹林鎮 60375 36859 36029 830
鶯歌鎮 36864 27449 26726 723
三峽鎮 36298 25769 25121 648
土城鄉 74176 49254 47763 1491
#5 273985 183286 178605 4681 21 18 3 10 9 1
三重市 220220 142400 138838 3562
蘆洲鄉 53765 40886 39767 1119
#6 227104 163855 159728 4127 26 22 4 9 8 1
新莊市 154058 105025 102345 2680
泰山鄉 28407 21744 21264 480
@2
五股鄉 26383 20846 20308 538
林口鄉 18256 16240 15811 429
#7 77052 59391 57901 1490 7 5 2 3 3 0
淡水鎮 49951 37002 35989 1013
八里鄉 10243 8890 8649 241
三芝鄉 10582 8015 7885 130
石門鄉 6276 5484 5378 106
#8 78040 54248 52717 1531 7 5 2 3 2 1
汐止鎮 54258 36100 35062 1038
金山鄉 11840 8655 8514 141
萬里鄉 11942 9493 9141 352
#9 59494 39572 38540 1032 5 5 0 2 2 0
瑞芳鎮 35720 23942 23296 646
雙溪鄉 8667 4596 4522 74
貢寮鄉 9678 6614 6444 170
平溪鄉 5429 4420 4278 142
#10 162890 94350 91865 2485 13 10 3 5 4 1
新店市 144901 79653 77565 2088
@3
深坑鄉 7879 6297 6105 192
石碇鄉 5059 4090 3991 99
坪林鄉 3790 3407 3324 83
烏來鄉 1261 903 880 23
#11 6440 3651 3480 171 3 3 0 1 1 0
板橋市 519 275 265 10
三重市 201 96 90 6
中和市 482 251 244 7
永和市 127 52 51 1
新莊市 670 337 315 22
新店市 361 165 152 13
樹林鎮 745 460 443 17
鶯歌鎮 208 111 100 11
三峽鎮 96 42 40 2
淡水鎮 120 55 54 1
汐止鎮 686 466 454 12
瑞芳鎮 463 281 267 14
土城鄉 866 462 435 27
@4
蘆洲鄉 343 226 214 12
五股鄉 127 78 73 5
泰山鄉 142 94 90 4
林口鄉 167 122 118 4
深坑鄉 16 11 11 0
石碇鄉 2 1 1 0
坪林鄉 0 0 0 0
三芝鄉 16 9 8 1
石門鄉 1 1 1 0
八里鄉 26 22 21 1
平溪鄉 14 12 11 1
雙溪鄉 2 1 1 0
貢寮鄉 0 0 0 0
金山鄉 7 0 0 0
萬里鄉 12 8 8 0
烏來鄉 21 13 13 0
#12 2034 1120 1082 38 1 1 0 1 1 0
板橋市 144 53 52 1
@5
三重市 82 21 21 0
中和市 98 24 21 3
永和市 41 7 7 0
新莊市 123 56 50 6
新店市 149 54 53 1
樹林鎮 74 16 16 0
鶯歌鎮 52 22 21 1
三峽鎮 18 9 9 0
淡水鎮 58 25 23 2
汐止鎮 13 6 6 0
瑞芳鎮 7 2 2 0
土城鄉 98 38 32 6
蘆洲鄉 56 30 29 1
五股鄉 18 12 10 2
泰山鄉 37 18 15 3
林口鄉 17 7 6 1
深坑鄉 6 3 3 0
石碇鄉 0 0 0 0
@6
坪林鄉 0 0 0 0
三芝鄉 1 1 1 0
石門鄉 4 2 2 0
八里鄉 17 15 15 0
平溪鄉 0 0 0 0
雙溪鄉 1 1 1 0
貢寮鄉 1 1 1 0
金山鄉 1 1 1 0
萬里鄉 11 9 8 1
烏來鄉 907 687 677 10
"""


def parse():
    districts = []
    for line in TRANSCRIPT.strip().splitlines():
        if line.startswith('@'):
            page = int(line[1:])
            continue
        key, *vals = line.split()
        n = list(map(int, vals))
        assert n[0] >= n[1] == n[2] + n[3] >= 0, line
        r = dict(pdf_page=page, statistics=dict(zip(FIELDS, n[:4])))
        if key.startswith('#'):
            assert n[4] == n[5]+n[6] and n[7] == n[8]+n[9], line
            r.update(candidates=dict(zip(('total', 'male', 'female'), n[4:7])),
                     elected=dict(zip(('total', 'male', 'female'), n[7:10])))
            d = int(key[1:])
            if not d:
                county = r
            else:
                district = dict(district=d, electorate='regional' if d <= 10 else 'plains' if d == 11 else 'mountain', **r, towns=[])
                districts.append(district)
        else:
            district['towns'].append(dict(town=key, **r))
    assert [len(d['towns']) for d in districts] == [1,1,1,4,2,4,4,3,4,5,29,29]
    # Preserve source-level mismatches instead of rewriting an independently printed total.
    closures = []
    for row, parts in [(county, districts), *((d, d['towns']) for d in districts)]:
        for f in FIELDS:
            printed = row['statistics'][f]
            sum_parts = sum(p['statistics'][f] for p in parts)
            if sum_parts != printed:
                closures.append(dict(district=row.get('district'),field=f,printed=printed,sum_parts=sum_parts))
    for f in ('candidates', 'elected'):
        for detail in ('total','male','female'):
            assert county[f][detail] == sum(d[f][detail] for d in districts), (f, detail)
    seats = [11, 8, 5, 7, 10, 9, 3, 3, 2, 5, 1, 1]
    reserved = [1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0]
    for row, seats_n, women_n in zip(districts, seats, reserved, strict=True):
        row.update(statutory_seats=seats_n, women_reserved_seats=women_n)
    return dict(schema_version=1, office='council', nature='regular', date='1990-01-20', county='臺北縣',
                source=dict(directory='https://web.cec.gov.tw/tpcec/article/16568', url=URL, sha256=SHA, printed_pages=list(range(377,383))),
                companion_source=dict(url='https://drive.google.com/file/d/1A68nTfWkkYD3vDlJ4TKi4hVFBzwtvXaJ/view',
                                      sha256='9972c5f7701da5a29b3a485ba745a39051c7b48fc07229973fa4849a0260ad91',
                                      printed_pages=[288, 296], pdf_pages=[142, 150],
                                      district_12_discrepancy='表5-11誤刊平地；正文印296明示山地。'),
                county_total=county, districts=districts, closure_differences=closures)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--input', type=Path, help='Optionally verify downloaded original PDF bytes')
    ap.add_argument('--output', type=Path)
    args = ap.parse_args()
    if args.input and hashlib.sha256(args.input.read_bytes()).hexdigest() != SHA:
        ap.error('original scan SHA-256 mismatch')
    result = json.dumps(parse(), ensure_ascii=False, indent=2) + '\n'
    if args.output:
        args.output.write_text(result, encoding='utf-8')
    else:
        print(result, end='')


if __name__ == '__main__':
    main()
