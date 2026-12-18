#!/usr/bin/env python3
"""Replay both county reference PDFs against the published Penghu precinct data."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

sources = (
    ('president', '77ca4fbad83b28b9cecdd2f5a276c51fa567dc1d1da67a93a83b19a560d673b6'),
    ('regional', '098d316172eb5d037ec86355cf94bb3ef76341fa283c61b3875043c935bcce2d'),
)
towns = ['马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡']
sizes = [52,23,16,12,10,6]

def rows(path, digest):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, path
    pages = subprocess.check_output(['pdftotext','-layout',str(path),'-'], text=True).split('\f')
    result = {}
    county = None
    for n, page in enumerate(pages[:7], 1):
        subtotal = None
        these = []
        for line in page.splitlines():
            t = line.split()
            if not t:
                continue
            if t[0] == '合計' and len(t) == 12:
                subtotal = [int(x.replace(',','')) for x in t[1:11]]
                if n == 1:
                    county = subtotal
            if n == 1 or len(t) != 13 or not t[0].isdigit() or not re.match(r'^[\u3400-\u9fff]', t[1]):
                continue
            k = int(t[0])
            a = [int(x.replace(',','')) for x in t[2:12]]
            assert k not in result and sum(a[:3]) == a[3] and a[3]+a[4] == a[5]
            assert a[5]+a[6] == a[7] and a[7]+a[8] == a[9]
            these.append(a)
            result[k] = (n, t[1], a)
        if n > 1:
            assert len(these) == sizes[n-2], (n,len(these))
            assert subtotal == [sum(r[j] for r in these) for j in range(10)], (n,subtotal)
    assert sorted(result) == list(range(1,120))
    assert county == [sum(a[j] for _,_,a in result.values()) for j in range(10)]
    return result

if __name__ == '__main__':
    pdf_dir=Path(sys.argv[1])
    president=json.loads(Path(sys.argv[2]).read_text())
    regional=json.loads(Path(sys.argv[3]).read_text())
    p={}
    assert president['fields']==['station','profileRow','voteRows','valid_votes','invalid_votes','ballots_cast','registered_voters','votes']
    for unit,recs in president['byUnit'].items():
        if not unit.startswith('10:016:'):
            continue
        for st,_,_,valid,invalid,ballots,eligible,votes in recs:
            n=int(st)
            assert n not in p
            p[n]=(int(unit.split(':')[3])//10+1, votes+[valid,invalid,ballots,eligible])
    assert len(p)==119 and len(regional['rows'])==119
    r={int(x['station']): (x['pdfPage'],x['villageLabelAsPrinted'],x['ballotVotes']+[x['valid'],x['invalid'],x['ballots'],x['electorate']],x['town']) for x in regional['rows']}
    assert len(r)==119
    for ballot,digest in sources:
        data=rows(pdf_dir/(ballot+'.pdf'),digest)
        for k,(page,label,nums) in data.items():
            core=nums[:6]+[nums[9]]
            if ballot=='president':
                assert p[k]==(page,core), (ballot,k,p[k],page,core)
            else:
                assert r[k]==(page,label,core,towns[page-2]), (ballot,k,r[k],page,core,label)
        print(ballot, len(data), len(data)*3, len(data)*4, 'all county and town subtotals reconcile')
    assert rows(pdf_dir/'regional.pdf',sources[1][1])[29][2][5:8]==[685,1,686]  # ballot-control exception; public actual turnout remains 685
