"""Reproduce the 1990 Yilan township mayor archive from the verified CEC PDF."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys

PDF = 'https://web.cec.gov.tw/api/file/a3109aef-d5d1-493b-b60a-38853d8d5808.pdf'
SHA = '5383e22ead398274f416291e95e6f0c6ea9076ecf0dfbb17e7f9cedb932090cd'
CHRONICLE = 'https://www.lotong.gov.tw/TW/%E7%BE%85%E6%9D%B1%E9%8E%AE%E5%BF%97/04_%E7%AC%AC%E5%9B%9B%E7%AF%87%E6%94%BF%E4%BA%8B%E7%AF%87.pdf'
TOWNS = '宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 員山鄉 壯圍鄉 五結鄉 冬山鄉 三星鄉 大同鄉 南澳鄉'.split()
COUNTS = [2,3,4,3,2,2,3,2,1,3,2,6]
ROW = re.compile(r'^\s*(?:([\u4e00-\u9fff]+)\s+)?(\d+)\s+(\S+)\s+(?:(男|女)\s+)?(?:(中國國民黨)\s+)?([0-9,]+)\s+(是|否)\s*$')

def compile_pdf(pdf):
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != SHA:
        raise ValueError('Unexpected PDF')
    pages = [p for p in subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f') if p.strip()]
    if len(pages)!=2 or '宜蘭縣第 11 屆鄉鎮市長選舉結果清冊' not in pages[0] or '79.01.20' not in pages[0]:
        raise ValueError('Wrong date, office, or edition')
    towns, batch = [], []
    for p, page in enumerate(pages,1):
        for line in page.splitlines():
            m=ROW.match(line)
            if not m:
                continue
            printed, number, name, gender, party, votes, elected=m.groups()
            i=len(towns)
            if i>=len(TOWNS) or int(number)!=len(batch)+1 or (printed is not None and printed!=TOWNS[i]):
                raise ValueError('District/ballot order: '+line)
            batch.append(dict(number=int(number),name=name,gender=gender,nomination_as_printed=party,
                              votes=int(votes.replace(',','')),elected=elected=='是',pdf_page=p))
            if len(batch)==COUNTS[i]:
                if sum(c['elected'] for c in batch)!=1:
                    raise ValueError('Expected one official elected mark')
                towns.append(dict(town=TOWNS[i],candidates=batch,candidate_vote_sum=sum(c['votes'] for c in batch)))
                batch=[]
    flat=[c for town in towns for c in town['candidates']]
    if batch or len(towns)!=12 or len(flat)!=33 or sum(c['votes'] for c in flat)!=189642:
        raise ValueError('Unexpected original roster totals')
    return dict(schema_version=1,office='township',nature='regular',date='1990-01-20',county='宜蘭縣',
                source=dict(url=PDF,sha256=SHA,pdf_pages=[1,2],title='宜蘭縣第11屆鄉鎮市長選舉結果清冊',
                            external_title_warning='外部索引誤稱第7屆省議員，以首面第11屆鄉鎮市長及79.01.20投票日為準。'),
                luodong_chronicle=dict(url=CHRONICLE,pdf_page=31,printed_page=179,town='羅東鎮',
                    registered_voters=39499,ballots_cast=24172,published_turnout_percent='61.20',valid_votes=None,invalid_votes=None,
                    candidate_count=3,elected_name='陳國賢'),
                notes=['作為當届候選人選舉資料，照錄原字形。陳富蓮性別原表未填；林仁達原表明示男。','本表明示12條中國國民黨推薦；其他21個原空格不視作無黨籍。',
                       '羅東鎮志另印第11屆鎮長投票資料，不能與同日縣議員第4區互用；未由票數差額倒填有效或無效票。',
                       '本檔不推斷當屆現任與精確繪圖邊界，不作為整個1990年度資料完整的證明。'],
                towns=towns)

if __name__=='__main__':
    src, dest=map(Path, sys.argv[1:])
    dest.write_text(json.dumps(compile_pdf(src),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
