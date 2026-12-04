"""Build the checked 1990 Yilan council archive from its three-page original PDF."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

PDF = 'https://web.cec.gov.tw/api/file/0965a18d-e101-4921-bee3-e56b5e0dd062.pdf'
PDF_SHA = '77ee0abe50c01629f732c321a2e7611ed29c15c18918408271cfadd2bb81e3df'
INDEX = 'https://web.cec.gov.tw/ilec/article/23633'
CHRONICLE = 'https://www.lotong.gov.tw/TW/%E7%BE%85%E6%9D%B1%E9%8E%AE%E5%BF%97/04_%E7%AC%AC%E5%9B%9B%E7%AF%87%E6%94%BF%E4%BA%8B%E7%AF%87.pdf'
ROW = re.compile(r'(\d+)\s+(.*?)\s+(男|女)\s+(?:(中國國民黨|民主進步黨|無)\s+)?([0-9,]+)\s+(是|否)(?:\s+(婦女保障))?$')
COUNTS = (13, 8, 7, 7, 9, 4, 9, 1, 2)
WINNERS = (6, 5, 4, 4, 6, 2, 4, 1, 1)
TOWNS = ('宜蘭市', '頭城鎮 礁溪鄉', '壯圍鄉 員山鄉', '羅東鎮', '五結鄉 冬山鄉',
         '三星鄉 大同鄉', '蘇澳鎮 南澳鄉', '宜蘭市 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 三星鄉 大同鄉', '羅東鎮 蘇澳鎮 五結鄉 冬山鄉 南澳鄉')


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != PDF_SHA:
        raise ValueError('Unexpected original PDF SHA-256')
    pages = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True).split('\f')
    while pages and not pages[-1].strip():
        pages.pop()
    if len(pages) != 3 or '宜蘭縣第 12 屆縣議員選舉結果清冊' not in pages[0] or '79.01.20' not in pages[0]:
        raise ValueError('Wrong original date, office or edition')
    out = []
    current = []
    duplicate = 0
    for page, layout in enumerate(pages, 1):
        for line in layout.splitlines():
            m = ROW.search(line)
            if not m:
                continue
            n, name, gender, party, v, elected, quota = m.groups()
            r = dict(number=int(n), name=''.join(name.split()), gender=gender, nomination_as_printed=party,
                     votes=int(v.replace(',', '')), elected=elected == '是', remark_as_printed=quota, pdf_page=page)
            if len(out) == len(COUNTS) and not current:
                if r != out[-1]['candidates'][-1]:
                    raise ValueError('Non-identical trailing candidate; do not deduplicate')
                duplicate += 1
                continue
            if r['number'] != len(current)+1:
                raise ValueError('Wrong ballot sequence: '+line)
            current.append(r)
            if len(current) == COUNTS[len(out)]:
                i = len(out)
                if sum(r['elected'] for r in current) != WINNERS[i]:
                    raise ValueError('Unexpected certified winner count')
                out.append(dict(number=i+1, electorate='mountain' if i>=7 else 'regional',
                                electorate_limit_as_printed='非山地原住民' if i in (5,6) else '山地原住民' if i>=7 else None,
                                towns_as_printed=TOWNS[i].split(), candidate_vote_sum=sum(r['votes'] for r in current),
                                elected_count=WINNERS[i], candidates=current))
                current = []
    if len(out) != 9 or current or duplicate != 1 or sum(x['candidate_vote_sum'] for x in out) != 195184:
        raise ValueError('Unexpected original roster totals')
    return dict(schema_version=1, office='council', nature='regular', date='1990-01-20', county='宜蘭縣',
                source=dict(index=INDEX, url=PDF, sha256=PDF_SHA, pdf_pages=[1,2,3],
                            source_title='宜蘭縣第12屆縣議員選舉結果清冊',
                            external_title_warning='舊索引標題誤標第10屆；以首頁第12屆及實際投票日79.01.20為準。'),
                companion_sources=dict(luodong_chronicle=dict(url=CHRONICLE, printed_page=192, pdf_page=44,
                    reported_county_candidates=60, reported_county_seats=33, reported_district_candidates=7,
                    reported_district_elected=4, district=4, registered_voters=40279, ballots_cast=24498,
                    published_turnout_percent='60.82', valid_votes=None, invalid_votes=None),
                    name_review=dict(name='游濸木', district=3, number=7,
                    url='https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=002&dataLevel=D&dataType=tickets&deptCode=000&legisId=00&liCode=0000&prvCode=03&subjectId=D2&themeId=7c61e665a3315cc23d1c4b7896e6b0fb&typeId=ELC',
                    scope='公庫後屆壯圍鄉同名佐證，只供辨字；不使用後屆推薦、票數或當選資料。')),
                source_artifacts=dict(duplicated_rows=[dict(district=9,number=2,name='陳生喜',votes=763,pdf_page=3,count_as_printed=2)],
                   repeated_district_heading=dict(district=3,pdf_page=1), continuations=[dict(district=3,number=7,pdf_page=2)],
                   scope_separator_note='第八區原文在員山鄉和三星鄉間缺頓號；分為兩個當時行政區。'),
                notes=['推薦政黨的空白和明示「無」分開，不作無黨籍推定。','婦女保障只收第一選區12號備註，不推論各區應選婦女保障名額。',
                       '候選人票數合計不是獨立核對的有效票；只錄當屆鎮志所載羅東第四區兩個統計值，不以差額推無效票。','本檔無當屆現任或歷史測繪邊界；第八與第九選區是山地，不能用當代第八、第九區或平地選區替代。'],
                districts=out)


if __name__ == '__main__':
    original, destination = map(Path, sys.argv[1:])
    destination.write_text(json.dumps(extract(original), ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
