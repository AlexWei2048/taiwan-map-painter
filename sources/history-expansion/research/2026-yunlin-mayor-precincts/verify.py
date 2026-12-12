"""Reproduce extracted CSV: python verify.py official.pdf /path/to/assets/history-2026.json."""
import csv, hashlib, io, json, re, subprocess, sys
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

HERE = Path(__file__).resolve().parent
HEAD = ('page town_original village_original precinct vote_1 vote_2 vote_3 vote_4 '
        'valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters turnout_percent').split()
N = r'([\d,]+)'
TAIL = r'\s+'.join([N]*11+[r'(\d+\.\d+)'])
STATION = re.compile(r'^\s+(\S+)\s+(\d{4})\s+'+TAIL+r'\s*$')
TOWN = re.compile(r'^(\S+?[鄉鎮市])\s+'+TAIL+r'\s*$')

def numbers(parts):
    return tuple(int(x.replace(',','')) for x in parts[:-1])+(parts[-1],)

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == '2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f'
    pages = subprocess.check_output(['pdftotext','-f','1','-l','24','-layout',str(pdf),'-'],text=True).split('\f')[:24]
    rows, subs = [], {}
    town = None
    for page, content in enumerate(pages,1):
        assert '縣表3-1' in content and all(n in content for n in ('吳炳輝','張嘉郡','劉建國','林佳瑜'))
        for line in content.splitlines():
            if m:=TOWN.fullmatch(line):
                town = m[1]
                assert town not in subs
                subs[town] = numbers(m.groups()[1:])[:-1]
            elif m:=STATION.fullmatch(line):
                assert town is not None
                rows.append((page,town,m[1],m[2],*numbers(m.groups()[2:])))
    return rows,subs

def total(vectors):
    return tuple(map(sum,zip(*vectors)))

def village_rows(rows):
    by_village=defaultdict(list)
    for _,town,village,pid,*a in rows:
        by_village[(town,village)].append((pid,a[:-1]))
    return [(town,village,'|'.join(p for p,_ in parts),*total([a for _,a in parts]))
            for (town,village),parts in by_village.items()]

def csv_text(head, rows):
    s=io.StringIO(newline='')
    w=csv.writer(s,lineterminator='\n')
    w.writerow(head)
    w.writerows(rows)
    return s.getvalue()

def verify(rows,subs,current):
    assert [r[3] for r in rows] == [f'{i:04d}' for i in range(1,639)]
    assert len(subs) == 20
    for page,town,village,pid,*a in rows:
        v1,v2,v3,v4,valid,invalid,cast,not_cast,issued,unused,registered,turnout=a
        assert v1+v2+v3+v4 == valid and valid+invalid == cast and cast+not_cast == issued and issued+unused == registered
        assert Decimal(turnout)==(Decimal(cast)*100/registered).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
    derived = village_rows(rows)
    vm={t:total([r[3:] for r in derived if r[0]==t]) for t in subs}
    assert vm == subs
    main=json.loads(current.read_text())
    ids='mayor:10009'
    names=['吳炳輝','張嘉郡','劉建國','林佳瑜']
    expected={str(i): n for i,n in enumerate(names,1)}
    actual={x['ballot_number']:x['candidate_name_official'] for x in main['candidacies'] if x['contest_id']==ids}
    assert actual == expected,(actual,expected)
    top=total(subs.values())
    main_stats=lambda x:tuple(x[k] for k in ('valid_votes','invalid_votes','ballots_cast','registered_voters'))
    raw_stats=lambda x:tuple(x[i] for i in (4,5,6,10))
    cont=next(x for x in main['contests'] if x['contest_id']==ids)
    assert raw_stats(top)==main_stats(cont)
    md={x['town']:main_stats(x) for x in main['townProfiles'] if x['office']=='mayor' and x['county']=='云林县'}
    mr={(x['town'],x['number']):x['votes'] for x in main['rows'] if x['type']=='mayor' and x['county']=='云林县'}
    trans=str.maketrans('鄉鎮臺東庫羅桐內勢崙長','乡镇台东库罗桐内势仑长')
    aliases={'麥寮鄉':'麦寮乡','褒忠鄉':'褒忠乡','崙背鄉':'仑背乡','莿桐鄉':'莿桐乡'}
    assert len(md)==20 and len(mr)==84
    for town,v in subs.items():
        name=aliases.get(town,town.translate(trans))
        assert name in md,(town,name,sorted(md))
        assert md[name]==raw_stats(v),(town,md[name],raw_stats(v))
        assert tuple(mr[name,str(i)] for i in range(1,5))==v[:4],town
    assert tuple(mr['',str(i)] for i in range(1,5))==top[:4]
    print(f'PASS: {len(rows)} stations, {len(derived)} derived village units, 20 towns, 84 existing candidate totals and 84 existing core statistics reconcile; county {top}')

if __name__=='__main__':
    pdf,current=map(Path,sys.argv[1:3])
    rows,subs=extract(pdf)
    verify(rows,subs,current)
    expected_files={'precincts.csv':csv_text(HEAD,rows),'village-derived.csv':csv_text(['town_original','village_original','precincts']+HEAD[4:-1],village_rows(rows))}
    for filename,data in expected_files.items():
        p=HERE/filename
        if '--write' in sys.argv:
            p.write_text(data,encoding='utf-8')
        else:
            assert p.read_text(encoding='utf-8')==data, filename
