"""Decode the Tainan CEC's malformed PDF text layer and check 37 original district subtotals."""
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SOURCE = dict(url='https://web.cec.gov.tw/api/file/e75b3706-6249-4d38-aa26-82594fd30ce7.pdf',
              index='https://web.cec.gov.tw/tnec/article/5529',
              sha256='c26433ef56e523b9b0234def31d43f07ce8af88067db3601fd919c5ebf560d62',
              form='市表3-1', election_date='2010-11-27', printed_at='2010-11-27 21:41:42')
TBL = str.maketrans('123456789:-/','0123456789,.')
# Printed labels were transcribed from the rendered leftmost column.
# When a page has two subtotals, the upside-down text layer orders them bottom first.
TOWNS = {
    1:[('後壁區','后壁区')], 2:[('白河區','白河区')], 3:[('鹽水區','盐水区'),('東山區','东山区')],
    5:[('新營區','新营区')], 6:[('柳營區','柳营区')], 7:[('北門區','北门区')],
    8:[('學甲區','学甲区')], 9:[('將軍區','将军区')], 10:[('六甲區','六甲区'),('下營區','下营区')],
    11:[('麻豆區','麻豆区')], 12:[('官田區','官田区')], 13:[('七股區','七股区')],
    14:[('佳里區','佳里区')], 15:[('西港區','西港区')], 16:[('善化區','善化区')],
    17:[('安定區','安定区')], 18:[('山上區','山上区'),('大內區','大内区')], 19:[('新化區','新化区')],
    20:[('南化區','南化区'),('楠西區','楠西区')], 21:[('左鎮區','左镇区'),('玉井區','玉井区')],
    22:[('新市區','新市区')], 23:[('永康區','永康区')], 27:[('安南區','安南区')],
    31:[('北區','北区')], 33:[('中西區','中西区')], 35:[('安平區','安平区')],
    36:[('東區','东区')], 39:[('南區','南区')], 42:[('仁德區','仁德区')],
    44:[('歸仁區','归仁区')], 45:[('關廟區','关庙区')], 46:[('龍崎區','龙崎区')]}
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
NUMBERS = ('turnout_printed_pct','registered_voters','unused_ballots','ballots_issued','unreturned_ballots',
           'ballots_cast','invalid_votes','valid_votes','ballot_2_votes','ballot_1_votes')


def extract(pdf):
    assert sha256(pdf.read_bytes()).hexdigest()==SOURCE['sha256']
    raw = subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
    rows = []
    for page, body in enumerate(raw.split('\f'),1):
        if not body.strip():
            continue
        ranges = []
        for line in body.splitlines():
            if not re.match(r'^\s*[1-9:]+/[1-9:]+\s',line) or not re.search(r'୔.*!\s*!\s*',line):
                continue
            # Two known adjacent columns collapse to a single space in -layout.
            if page in (12,15):
                line = re.sub(r'^(\s*\S+\s+\S+) (\S+\s{2,})',r'\1  \2',line,count=1)
            t = re.split(r'\s{2,}',line.strip(),maxsplit=10)
            assert len(t)==11 and all(re.fullmatch(r'[1-9:/\- ]+',x) for x in t[:10]), (page,t)
            cells = [x.replace(' ','')[::-1].translate(TBL).replace(',','') for x in t[:10]]
            ranges.append(dict(zip(NUMBERS,[cells[0],*map(int,cells[1:])])))
        labels = TOWNS.get(page,[])
        assert len(ranges)==len(labels),(page,ranges,labels)
        rows.extend(dict(pdf_page=page,town_printed=a,town=b,**r) for (a,b),r in zip(labels,ranges))
    return dict(source=SOURCE,by_ballot_number={'1':'郭添財','2':'賴清德'},district_subtotals=rows)


def verify(data):
    h = json.loads((ROOT/'assets/history-local-2010.json').read_text())
    profiles = {r['town']:{f:r[f] for f in FIELDS} for r in h['townProfiles'] if r['county']=='台南市' and r['office']=='mayor'}
    votes = {(r['town'],r['number']):r['votes'] for r in h['rows'] if r['type']=='mayor' and r['county']=='台南市'}
    city = next(r for r in h['contests'] if r['election_id']=='2010-mayor' and r['county_id']=='台南市')
    rows = data['district_subtotals']
    assert len(rows)==len(profiles)==37 and {r['town'] for r in rows}==set(profiles)
    for r in rows:
        t=r['town']
        assert {f:r[f] for f in FIELDS}==profiles[t], (r,profiles[t])
        for n in ('1','2'):
            assert r[f'ballot_{n}_votes']==votes[t,n]
        assert r['ballot_1_votes']+r['ballot_2_votes']==r['valid_votes']
        assert r['valid_votes']+r['invalid_votes']==r['ballots_cast']
        assert r['ballots_cast']+r['unreturned_ballots']==r['ballots_issued']
        assert r['ballots_issued']+r['unused_ballots']==r['registered_voters']
        pct=(Decimal(r['ballots_cast'])*100/r['registered_voters']).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
        assert pct==Decimal(r['turnout_printed_pct']),(r,pct)
    assert all(sum(r[f] for r in rows)==city[f] for f in FIELDS)
    assert all(sum(r[f'ballot_{n}_votes'] for r in rows)==votes['',n] for n in ('1','2'))
    print('37 districts, 74 candidate votes, 148 mandatory totals and 37 printed turnout rates checked; city totals reconcile.')


if __name__=='__main__':
    path=HERE/'evidence.json'
    args=[x for x in sys.argv[1:] if x!='--build']
    data=extract(Path(args[0])) if args else json.loads(path.read_text())
    verify(data)
    output=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if '--build' in sys.argv:
        path.write_text(output)
    else:
        assert path.read_text()==output
