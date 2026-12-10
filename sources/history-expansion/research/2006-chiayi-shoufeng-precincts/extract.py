#!/usr/bin/env python3
"""Rebuild returns from Chiayi's official PDF and the Shoufeng facsimile transcription."""
import csv
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

here = Path(__file__).parent
out = Path(sys.argv[1])
pdf = Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == '0935d451420d602a149af059cee75772b74113b184657fe1547ab3b961ccfad6'
archive = {c['id']:c for c in json.loads(Path('assets/history-by-elections.json').read_text())['contests']}
CY = 'by:legislative:2006-03-11:嘉义市:all'
SF = 'by:township:2006-11-04:花莲县:壽豐鄉'
columns = ['votes1','votes2','valid','invalid','ballots','issuedNotCast','issued','unused','electorate']
def pct(a,b):
    return (Decimal(a)*100/b).quantize(Decimal('.01'),ROUND_HALF_UP)
def validate(vals, percent):
    a,b,v,i,t,d,e,f,g = vals
    assert min(vals)>=0 and a+b==v and v+i==t and t+d==e and e+f==g and pct(t,g)==Decimal(percent)
def check_main(contest, values):
    assert [x['votes'] for x in sorted(contest['candidates'],key=lambda a:a['number'])] == values[:2]
    assert all(contest['turnout'][k] == values[columns.index(k)] for k in ('valid','invalid','ballots','electorate'))
def write(name, h, r):
    with (out/name).open('w',encoding="utf-8",newline="") as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(h); w.writerows(r)
def sums(rows):
    return list(map(sum,zip(*rows)))

summary={}; chiayi=[]
txt=subprocess.check_output(['pdftotext','-layout',pdf,'-'],text=True)
for page, body in enumerate(txt.split('\f'),1):
    for line in body.splitlines():
        if not re.match(r'^\s*(?:\d+\s|全市合計|[東西]區小計)',line):
            continue
        pieces=line.split()
        lead,values = pieces[:-10],pieces[-10:-1]
        vals=[int(x.replace(',','')) for x in values]
        rate=pieces[-1].removesuffix('%')
        validate(vals,rate)
        if len(lead)==1:
            summary[lead[0]]=vals
        else:
            if lead in ([str(n), "西區"] for n in (126,127,128)):
                assert page==4
                lead.append("磚")  # Visible partial PDF label; no implicit fill-down.
            n,district,village=lead
            chiayi.append([int(n),district,village,*vals,rate,page])
assert [r[0] for r in chiayi] == list(range(1,190))
assert set(summary)=={'全市合計','東區小計','西區小計'}
assert sums([r[3:12] for r in chiayi])==summary['全市合計']
check_main(archive[CY],summary['全市合計'])
for r in archive[CY]['town_results']:
    name=r['name']
    aggregate=sums([s[3:12] for s in chiayi if s[1]==name])
    assert aggregate==summary[name+'小計']
    check_main(r,aggregate)
write('chiayi-precincts.csv',['station','districtSource','villageSource',*columns,'turnoutPctSource','pdfPage'],chiayi)
villages={}
for _,district,village,*fields in chiayi:
    villages.setdefault((district,village),[]).append(fields[:9])
write('chiayi-village-rollup.csv',['districtSource','villageSource','stationCount',*columns],
      [[*k,len(v),*sums(v)] for k,v in villages.items()])

shoufeng=[]
with (here/'shoufeng-transcription.csv').open() as f:
    for row in csv.DictReader(f):
        n=int(row['station'])
        vals=[int(row['ballotsPrinted' if k=='ballots' else k]) for k in columns]
        printed=vals[4]
        # Keep printed 56 in the archival field. The separate reconciliation value
        # is derived from valid 53 + invalid 1, independently supported by issued,
        # turnout rate 45.76%, and the printed aggregate column.
        if n==21:
            assert printed==56 and vals[2]+vals[3]==vals[6]==54 and vals[5]==0
            assert pct(printed,vals[8]) != Decimal(row['turnoutPctPrinted'])
            vals[4]=54
        validate(vals,row['turnoutPctPrinted'])
        shoufeng.append([n,row['locationSource'],*vals,row['turnoutPctPrinted'],printed,
                        'derived-reconciled-exception' if n==21 else 'as-printed',1])
assert [r[0] for r in shoufeng]==list(range(1,22))
tally=sums([r[2:11] for r in shoufeng])
assert tally==[3414,4131,7545,97,7642,0,7642,7681,15323]
assert sum(r[12] for r in shoufeng)==7644
check_main(archive[SF],tally)
write('shoufeng-precincts.csv',['station','locationSource',*columns,'turnoutPctSource','ballotsPrinted','ballotsStatus','pdfPage'],shoufeng)
print(CY,len(chiayi),len(villages),dict(Counter(r[1] for r in chiayi)))
print(SF,len(shoufeng),'source raw cast 7644 / reconciled 7642')
