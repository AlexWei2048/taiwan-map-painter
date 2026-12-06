"""Verify original 2011-03-05 by-election scope and official Tainan returns."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import unicodedata
import csv
import io

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
WORKBOOK='https://web.cec.gov.tw/api/file/9abfc179-270c-4c95-9b9c-7445ddf8c81e.pdf'
SCOPE='https://web.cec.gov.tw/api/file/40ef86f0-2ee0-4c53-ac7d-75642705b533.pdf'
SHAS=('38946cc8e8f7f21006c0b9af8813522185a7e15c84ba49bbabfa99ba26291473',
      'f81e502b20e1eed97e1f66a7fbbc0b04b80e67eb7c1ae876e3c0fde0a72c3f32')
FIELDS=('candidate_1','candidate_2','candidate_3','valid','invalid','ballots','unreturned','issued','unused','electorate','turnout_pct')
SCOPE_CITY={'台南市':'臺南市','高雄市':'高雄市'}


def pages(pdf, sha):
    assert sha256(pdf.read_bytes()).hexdigest()==sha
    return unicodedata.normalize('NFKC',subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)).split('\f')


def extract(pdf, scope_pdf):
    wb=pages(pdf,SHAS[0])
    legal=pages(scope_pdf,SHAS[1])[0]
    scopes={}
    for city, raw in SCOPE_CITY.items():
        m=re.search(fr'{raw}第\s*4\s*選舉區[：:]\s+(\d+)\s+([\u3400-\u9fff、]+)\s*。',legal)
        scopes[city]=dict(seats=int(m[1]),towns=m[2].split('、'),page=1)
    roster=[]
    for m in re.finditer(r'^\s*([123])\s+(\S+)\s+([男女])\s+\d+\.\d+\.\d+\s+(?:(\S+黨)\s+)?([\d,]+)\s+([是否])\s*$',wb[223],re.M):
        ballot,name,sex,party,votes,mark=m.groups()
        roster.append(dict(number=int(ballot),name=name,gender=sex,party_printed=party,votes=int(votes.replace(',','')),elected=mark=='是',page=224))
    winners={}
    for city,raw in SCOPE_CITY.items():
        m=re.search(fr'{raw}第\s*\n\s*(\S+)\s+([男女])\s+\d+\.\d+\.\d+\s+(\S+黨)\s+([\d,]+)',wb[218])
        winners[city]=dict(name=m[1],gender=m[2],party=m[3],votes=int(m[4].replace(',','')),page=219)
    summary,stations={},[]
    row=re.compile(r'^\s*(.+?)\s+((?:[\d,]+\s+){10}\d+\.\d+%)\s*$')
    def decode(s):
        ns=s.replace(',','').replace('%','').split()
        return dict(zip(FIELDS,[*map(int,ns[:-1]),ns[-1]],strict=True))
    for ln in wb[225].splitlines():
        if m:=row.fullmatch(ln):
            summary[''.join(m[1].split())]=dict(page=226,**decode(m[2]))
    town=None
    for page in range(227,239):
        for ln in wb[page-1].splitlines():
            if not (m:=row.fullmatch(ln)):
                continue
            label=''.join(m[1].split())
            numbers=decode(m[2])
            if label in summary:
                assert all(numbers[f]==summary[label][f] for f in FIELDS)
                if label!='總計':
                    town=label
            else:
                s=re.match(r'^(\d{3})',label)
                assert s and town
                stations.append(dict(page=page,town=town,station=int(s[1]),**numbers))
    assert '71.01%' in wb[106] and summary['總計']['turnout_pct']=='27.57'
    return dict(sources={'workbook':dict(url=WORKBOOK,sha256=SHAS[0]),
                         'scope':dict(url=SCOPE,sha256=SHAS[1],notice='1003150007')},
                scopes=scopes,original_winners=winners,tainan_candidates=roster,tainan_subtotals=summary,
                turnout_conflict=dict(minutes_page=107,minutes_pct='71.01',return_page=226,return_pct='27.57')),stations


def check_accounting(r):
    assert sum(r[f'candidate_{n}'] for n in (1,2,3))==r['valid']
    assert r['valid']+r['invalid']==r['ballots']
    assert r['ballots']+r['unreturned']==r['issued']
    assert r['issued']+r['unused']==r['electorate']
    expected=(100*Decimal(r['ballots'])/Decimal(r['electorate'])).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
    assert expected==Decimal(r['turnout_pct']),(r,expected)


def verify(bundle,stations):
    by=json.loads((ROOT/'assets/history-by-elections.json').read_text())
    for city in SCOPE_CITY:
        cont=next(r for r in by['contests'] if r['id']==f'by:legislative:2011-03-05:{city}:4')
        assert cont['seats']==bundle['scopes'][city]['seats']==1
        assert {s['name'] for s in cont['town_results']}==set(bundle['scopes'][city]['towns'])
        winner,=filter(lambda c:c['elected'],cont['candidates'])
        assert all(winner[k]==bundle['original_winners'][city][k] for k in ('name','gender','party','votes'))
        if city=='台南市':
            ta=cont
    roster=bundle['tainan_candidates']
    assert len(roster)==3
    for r,s in zip(roster,ta['candidates'],strict=True):
        assert all(r[k]==s[k] for k in ('number','name','gender','votes','elected'))
        assert (r['party_printed'] or '無黨籍及未經政黨推薦')==s['party']
    summary=bundle['tainan_subtotals']
    assert set(summary)=={'總計',*bundle['scopes']['台南市']['towns']}
    assert [r['station'] for r in stations]==list(range(1,199))
    subtotals=defaultdict(lambda:defaultdict(int))
    for r in stations:
        check_accounting(r)
        for f in FIELDS[:-1]:
            subtotals[r['town']][f]+=r[f]
    for town in [dict(name='總計',**ta),*ta['town_results']]:
        n=town['name']
        r=summary[n]
        check_accounting(r)
        assert all(r[k]==v for k,v in town['turnout'].items())
        assert all(r[f'candidate_{x["number"]}']==x['votes'] for x in town['candidates'])
        if n=='總計':
            assert all(sum(r2[f] for n2,r2 in summary.items() if n2!='總計')==r[f] for f in FIELDS[:-1])
        else:
            assert subtotals[n]=={f:r[f] for f in FIELDS[:-1]},(n,subtotals[n],r)
    print('2 signed scopes/winners; 3 Tainan candidate profiles and 198 precinct returns reconcile to 3 town and 1 overall subtotal.')


if __name__=='__main__':
    ep, sp = HERE/'evidence.json', HERE/'tainan-precinct-numbers.csv'
    if len(sys.argv)>=3:
        bundle,stations=extract(Path(sys.argv[1]),Path(sys.argv[2]))
    else:
        bundle=json.loads(ep.read_text())
        stations=[{k:v if k in ('town','turnout_pct') else int(v) for k,v in r.items()} for r in csv.DictReader(io.StringIO(sp.read_text()))]
    verify(bundle,stations)
    j=json.dumps(bundle,ensure_ascii=False,indent=2)+'\n'
    buf=io.StringIO()
    writer=csv.DictWriter(buf,fieldnames=list(stations[0]),lineterminator='\n')
    writer.writeheader()
    writer.writerows(stations)
    if '--build' in sys.argv:
        ep.write_text(j)
        sp.write_text(buf.getvalue())
    else:
        assert j==ep.read_text() and buf.getvalue()==sp.read_text()
