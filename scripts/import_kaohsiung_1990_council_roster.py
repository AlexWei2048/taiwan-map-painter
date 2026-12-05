#!/usr/bin/env python3
"""Reproduce the 1990 Kaohsiung County council archive from the checked scan transcript."""
import argparse
import hashlib
import json
from pathlib import Path

BASE = 'https://web.cec.gov.tw/api/file/'
URL = BASE + 'f069404a-531c-4ab3-9726-5e2f6c1287b1.pdf'
SHA = '93b8d4b17dcc42fb990ff6c90b8ef7a1f0fe30a3f11e3219dbb21c17ac89399f'
ALT = BASE + '2060adba-8bf0-4186-9d09-80a09e64d852.pdf'
ALT_SHA = '2b069f621f89a40ea199cd50cd9578e176d768cffc3343cb4c8aa5fac6057f60'
COUNCIL = 'https://sp.kcc.gov.tw/parliament/index.asp?p4n=2&pn=4'
PARTY = {'K': '中國國民黨', 'D': '民主進步黨', 'N': '無', '.': None, '=': '〃',
         'K+': '中國國民黨推薦', 'D+': '民主進步黨推薦', 'W+': '工黨推薦'}
# Page markers and district markers. Then name / gender / party cell /
# votes / printed winner flag / optional printed reserved-election mark.
TRANSCRIPT = """
@1
#1
余正助 M N 4807 0
黃秉文 = . 5518 1
林景元 = D+ 2242 0
鄭良男 = K 4282 0
張緒信 = = 2726 0
郭振中 = = 1763 0
鄭西鴻 = D+ 3906 0
吳美澄 F K 5247 1
張簡朝雄 M = 6087 1
楊文雄 = . 7174 1
莊敏次 = D+ 2230 0
@2
吳珠惠 M K 6518 1
何堅心 = = 4821 0
王志恒 = K+ 4566 0
趙玉靈 = = 2761 0
李森永 = N 705 0
吳明光 = D+ 284 0
陳虎雄 = K 221 0
黃振塊 = = 7327 1
黃武龍 = D+ 215 0
楊振商 = K 1319 0
馮學樁 = = 2246 0
李明郎 = = 2855 0
@3
紀春財 M K 5207 1
吳南洋 = = 5911 1
林三郎 = = 6136 1
林惠文 = N 5771 1
葉登福 = . 3723 0
謝英隆 = K 4660 0
陳清淵 = = 4178 0
劉扶源 = = 5037 1
陳一雄 = = 3851 0
江吉源 = = 5767 1
王春得 = = 5243 1
蘇炎城 = N 5025 1
@4
鄭水池 M N 5039 1
張美瑤 F K 6325 1
林春祥 M = 389 0
陳炳復 = . 3485 0
馬天亮 = D+ 509 0
簡海源 = N 9711 1
楊雅雲 F D+ 3587 0
黃錦輝 M = 206 0
林崑漢 = N 6698 1
黃登勇 = D+ 6418 1
#2
蔡簡美雪 F = 7860 1
陳文賓 M = 3460 0
@5
劉清喃 M . 9025 1
吳鴻鳴 = K 8558 1
朱萬歷 = = 5522 0
黃憲南 = N 460 0
陳景琳 = D 4104 0
徐志明 = . 8419 1
郭真同 = K+ 8922 1
戴添貴 = W+ 5858 1
黃碧霞 F K 6488 1
#3
陳振勝 M . 5697 1
張金生 = D+ 4341 0
劉先譜 = K+ 4721 0
@6
蔡李美靈 F K 779 1 G
楊章明 M N 8688 1
戴進吉 = D+ 9083 1
張漢清 = K+ 6033 0
張志錠 = D+ 2184 1
吳鶴松 = . 11437 1
黃世德 = N 4486 0
林連森 = W+ 3253 0
韓國雄 = K 4604 0
林金田 = = 6179 1
#4
陳東海 = D+ 3117 0
朱銅樹 = = 7594 1
@7
王勝弘 M D+ 1206 0
陳明看 = K 7712 1
#5
宋萬春 = N 7261 1
李丙申 = K 2584 0
吳承璋 = = 7039 1
莊重川 = N 3728 0
陳義明 = . 8047 1
林丁來 = K 4685 0
劉受明 = D+ 223 0
程進添 = K 7039 1
王蔡月琴 F D 3458 0
蔡瑞峯 M N 416 0
@8
王麗花 F K 5575 1 G
王金雄 M D+ 7078 1
洪龍雄 M . 8496 1
葉發欉 M K 6898 0
李往 M K 9772 1
陳德成 M D+ 1961 0
薛福榮 M = 5328 0
#6
林商輅 M K 6571 1
李嘉俊 M N 7074 1
蕭王平 M D+ 6242 0
游陳秋香 F = 4955 0
盧中義 M K 6571 1
@9
傅林美惠 F K 4580 0
郭林彩鳳 F N 6673 1
#7
何錦昌 M D+ 3629 0
羅兆洪 M = 3924 1
羅進賢 M N 2947 0
鍾進元 M K 3402 0
劉達景 M = 3823 0
李憲章 M N 6550 1
黃輝芳 M N 6356 1
鍾義和 M D+ 1539 0
#8
陳萬貴 M N 267 0
姬文海 M K 275 1
@10
苗耀貴 M K 194 0
巫秋炳 M = 191 0
#9
謝瑞民 M = 710 0
謝張梅子 F N 739 1
洪賢 M K 281 0
#10
李明雄 M . 444 0
藍林鳳嬌 F K 123 0
趙樹寶 M = 519 1
許金德 M = 12 0
"""


def parse():
    districts = []
    last_gender = None
    for line in TRANSCRIPT.strip().splitlines():
        if line.startswith('@'):
            page = int(line[1:])
            continue
        if line.startswith('#'):
            group = {'number': int(line[1:]), 'candidates': []}
            districts.append(group)
            anchor = None
            continue
        name, g, p, vote, win, *remark = line.split()
        number = len(group['candidates']) + 1
        d = group['number']
        gender = {'M': '男', 'F': '女', '=': last_gender}[g]
        last_gender = gender
        literal = PARTY[p]
        # Resolve explicit ditto only from a readable, unbroken cell within the same contest.
        # A preceding blank or a previous district is NOT a formal nomination.
        if p != '=':
            anchor = literal
        election_printed = win == '1'
        conflict = d == 3 and number in (7, 8)
        canonical = '趙樹寰' if (d, number) == (10, 3) else None if '□' in name else name
        row = dict(number=number, name=canonical, name_as_printed=name, gender=gender, gender_as_printed='〃' if g == '=' else gender,
                   party_cell_as_printed=literal, party_cell_resolved=anchor,
                   nomination_as_printed=anchor.removesuffix('推薦') if anchor and anchor.endswith('推薦') else None,
                   votes=int(vote), elected_as_printed=election_printed, elected=None if conflict else election_printed,
                   remark_as_printed='保障名額當選' if remark else None, pdf_page=page)
        group['candidates'].append(row)
    assert [len(d['candidates']) for d in districts] == [45,11,13,4,17,7,8,4,3,4]
    for group in districts:
        group.update(candidate_vote_sum=sum(x['votes'] for x in group['candidates']),
                     elected_count_as_printed=sum(x['elected_as_printed'] for x in group['candidates']))
    return dict(schema_version=1, office='council', nature='regular', date='1990-01-20', county='高雄縣',
                source=dict(directory='https://web.cec.gov.tw/khec/article/11884', url=URL, sha256=SHA, printed_pages=list(range(548,558)),
                            alternate_scan=dict(url=ALT, sha256=ALT_SHA),
                            seated_members_source=COUNCIL,
                            nccu_spelling_check="https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28"),
                caveats=dict(
                    seat_record_count=53,
                    seat_disagreements=[dict(district=3, number=7, name='張漢清', votes=6033, printed_elected=False, seated_roster=True),
                                        dict(district=3, number=8, name='張志錠', votes=2184, printed_elected=True, seated_roster=False)],
                    identity_variants=[dict(district=10, number=3, original='趙樹寶', council='趙樹寰',
                                            reason='清冊第十選區第3號唯一標示當選；同屆同區議員以議會用字展示，保留原件異文。')],
                    geography='清冊只標選區序號；沒有另外核實當屆文字邊界、分鄉鎮統計或法定應選名額。',
                ), districts=districts)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--input', type=Path)
    ap.add_argument('--alternate', type=Path)
    ap.add_argument('--output', type=Path)
    args = ap.parse_args()
    for file, sha in [(args.input, SHA), (args.alternate, ALT_SHA)]:
        if file and hashlib.sha256(file.read_bytes()).hexdigest() != sha:
            ap.error('scan SHA-256 does not match the checked original')
    result = json.dumps(parse(), ensure_ascii=False, indent=2) + '\n'
    if args.output:
        args.output.write_text(result, encoding='utf-8')
    else:
        print(result, end='')


if __name__ == '__main__':
    main()
