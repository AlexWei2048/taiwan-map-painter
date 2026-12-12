"""Usage: python verify.py returns.pdf electorate.pdf mapping.ods bulletin.pdf assets/history-2026.json [evidence.json]."""
import collections
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

TOWNS = dict(zip('金城鎮 金寧鄉 金湖鎮 金沙鎮 烈嶼鄉 烏坵鄉'.split(),
                 '金城镇 金宁乡 金湖镇 金沙镇 烈屿乡 乌坵乡'.split()))
FIELDS = 'valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters turnout_percent'.split()
REQUIRED = ['valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters']
def pdf(path, last):
    return subprocess.check_output(['pdftotext', '-layout', '-f', '1', '-l', str(last), path, '-'], text=True).split('\f')[:last]
def fingerprint(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()
def index(items):
    result = {}
    for key, value in items:
        assert key not in result, key
        result[key] = value
    return result
def numbers(fields):
    return [int(s.replace(',', '')) for s in fields]
def read_electorate(path):
    rx = re.compile(r'^\s*('+'|'.join(TOWNS)+r')\s+(\d{4})\s+(?:[\d,]+\s+){4}([\d,]+)\s+.*$')
    return index((m[2], (m[1], numbers([m[3]])[0], page))
                 for page, body in enumerate(pdf(path, 2), 1) for line in body.splitlines()
                 if (m := rx.fullmatch(line)))
def read_assignment(path):
    with zipfile.ZipFile(path) as source:
        doc = ET.fromstring(source.read('content.xml'))
    rx = re.compile(r'^金門縣('+'|'.join(TOWNS)+r')第(\d{4})投開票所$')
    result = []
    for rowno, row in enumerate(doc.findall('.//{*}table-row'), 1):
        cells = [' '.join(''.join(p.itertext()) for p in cell.findall('{*}p')).strip() for cell in row]
        if cells and (m := rx.fullmatch(cells[0])):
            assert cells[3] and cells[4]
            result.append((m[2], (m[1], cells[3], cells[4], rowno)))
    return index(result)
PAGE_TOWN = '金城鎮 金城鎮 金寧鄉 烈嶼鄉 烏坵鄉 金湖鎮 金沙鎮'.split()
BALLOTS = {'金城鎮':'12','金寧鄉':'1234','烈嶼鄉':'12','烏坵鄉':'123','金湖鎮':'123','金沙鎮':'123'}
def read_returns(path):
    raw = subprocess.check_output(['pdftotext','-layout','-f','23','-l','29',path,'-'],text=True)
    pages = raw.split('\f')[:-1]
    assert len(pages)==7
    rx = re.compile(r'^\s*([\u3400-\u9fff]+[村里])\s+(\d{4})\s+([0-9,. ]+)\s*$')
    result = []
    for page,(town,body) in enumerate(zip(PAGE_TOWN,pages),23):
        assert '115年11月28日' in body and '縣表3-3' in body
        header, *_ = body.split('村里別',1) if '村里別' in body else (body,)
        assert all('（'+n+'）' in header for n in BALLOTS[town])
        for line in body.splitlines():
            m = rx.fullmatch(line)
            if m:
                fields = m[3].split()
                assert len(fields)==len(BALLOTS[town])+8, (page,line)
                raw_values=numbers(fields[:-1])
                raw_votes=dict(zip(BALLOTS[town],raw_values[:-7]))
                result.append((m[2],(town,m[1],page,raw_votes,raw_values[-7:]+[float(fields[-1])])))
    return index(result)
def total(rows):
    return dict(precinct_ids=[r['id'] for r in rows],
        votes_by_ballot={i:sum(r['votes_by_ballot'][i] for r in rows) for i in rows[0]['votes_by_ballot']},
        statistics={k:sum(r['statistics'][k] for r in rows) for k in FIELDS[:-1]})
def verify(ret,el,ods,bulletin,main_path):
    wording=''.join(pdf(bulletin,1)[0].split())
    assert '金湖鎮長原抽定號次第2號候選人因資格不合' in wording and '無效票' in wording
    returns, electorate, assignment=read_returns(ret),read_electorate(el),read_assignment(ods)
    ids=[f'{i:04}' for i in range(1,102)]
    assert all(sorted(i)==ids for i in (returns,electorate,assignment))
    precincts=[]
    for id in ids:
        town,village,page,votes,values=returns[id]
        etown,reg,ep=electorate[id]
        mtown,mvillage,neighborhoods,mrow=assignment[id]
        valid,invalid,cast,not_cast,issued,unused,registered,pct=values
        assert town==etown==mtown and village==mvillage, (id,town,village,mvillage)
        assert (sum(votes.values()),valid+invalid,cast+not_cast,issued+unused,reg)==(valid,cast,issued,registered,registered), (id,reg,registered)
        assert abs(100*cast/registered-pct)<0.0051
        blank_slots={}
        if town=='金湖鎮':
            assert votes['2']==0
            blank_slots['2']=votes.pop('2')
        precincts.append(dict(id=id,town=town,village_raw=village,neighborhoods_raw=neighborhoods,
            votes_by_ballot=votes,unqualified_ballot_slots_raw=blank_slots,statistics=dict(zip(FIELDS,values)),
            source_pages=dict(returns=page,registered_voters_cross_check=ep),mapping_sheet_row=mrow))
    m=json.loads(pathlib.Path(main_path).read_text())
    mainc={x['district_name']:x for x in m['contests'] if x['election_id']=='2026-township' and x['county_name']=='金门县'}
    mainr=[x for x in m['rows'] if x['type']=='township' and x['county']=='金门县' and x['level']=='town']
    assert len(mainc)==6 and len(mainr)==16
    towns=[]
    for town,normalized in TOWNS.items():
        rows=[x for x in precincts if x['town']==town]
        groups=dict.fromkeys(x['village_raw'] for x in rows)
        agg=total(rows)
        contest=mainc[normalized]
        candidates=[dict(ballot=x['number'],name=x['name'],candidateId=x['candidateId'],votes=x['votes']) for x in mainr if x['town']==normalized]
        candidates.sort(key=lambda x:int(x['ballot']))
        assert agg['votes_by_ballot']=={x['ballot']:x['votes'] for x in candidates}, (town,agg['votes_by_ballot'],candidates)
        assert all(agg['statistics'][k]==contest[k] for k in REQUIRED)
        towns.append(dict(town=town,normalized=normalized,contest_id=contest['contest_id'],candidates=candidates,**agg,
          villages=[dict(village=v,**total([r for r in rows if r['village_raw']==v])) for v in groups]))
    assert sum(len(g['villages']) for g in towns)==37
    return dict(precincts=precincts,towns=towns, county_statistics_only={k:sum(r['statistics'][k] for r in precincts) for k in FIELDS[:-1]})
if __name__=='__main__':
    *sources,main=sys.argv[1:6]
    result=verify(*sources,main)
    if len(sys.argv)>6:
        expected=json.loads(pathlib.Path(sys.argv[6]).read_text())
        assert {k:expected[k] for k in result}==result
        assert [s['sha256'] for s in expected['sources']]==list(map(fingerprint,sources))
        print('Verified 101 precincts, 37 village groups, six town contests, 16 candidate totals, 24 turnout totals, and Jinhu ballot slot 2 exclusion.')
    else:
        print(json.dumps(result,ensure_ascii=False))
