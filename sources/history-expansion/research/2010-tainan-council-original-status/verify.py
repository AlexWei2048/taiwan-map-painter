"""Parse the municipal Form 10-2 layout; verify against current production data."""
import argparse
import csv
import hashlib
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP

HERE = Path(__file__).parent
DEC = str.maketrans('123456789:-','0123456789,')
SHA = '562c2ca6c1052f2cdeef20d698adf430a09dc025f3c9d51a30d20accdb7833e7'

def num(raw):
    return int(''.join(raw.split())[::-1].translate(DEC).replace(',',''))

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA
    doc = subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
    results, district = [], 0
    for pg, page in enumerate(doc.rstrip('\f').split('\f'),1):
        rows = [l for l in page.splitlines() if re.match(r'^\s*[ࢂց]\s+',l)]
        for idx, l in enumerate(reversed(rows),1):
            p = re.split(r'\s{2,}',l.strip())
            assert len(p)>=4
            label = re.fullmatch(r'୔ᖐᒧ([1-:]+)ಃ',p[-1])
            if label:
                new = num(label[1])
                assert new == district+1, (pg,idx,new,district)
                district = new
                p = p[:-1]
            # Numeric columns only; name, DOB and other unused fields not exported.
            while p[-1]=='!':
                p=p[:-1]
            ballot = re.search(r'([1-:](?: *[1-:])*)\s*$',p[-1])
            elected, votes = p[0].split(maxsplit=1)
            assert ballot and district and elected in ('ࢂ','ց'), (pg,idx)
            results.append(dict(district=str(district),ballot_number=str(num(ballot[1])),pdf_page=str(pg),
                                row_from_top=str(idx),votes=str(num(votes)),elected='1' if elected=='ࢂ' else '0'))
    return results

def verify(results):
    base = json.loads(Path('assets/history-local-2010.json').read_text())
    cs = {r['contest_id']:r for r in base['contests'] if r['election_id']=='2010-council' and r['county_id']=='台南市'}
    candidates = {(cs[r['contest_id']]['district_number'],int(r['ballot_number'])):r for r in base['candidacies'] if r['contest_id'] in cs}
    assert len(results)==len(candidates)==130
    actual = set()
    votes,elected,types = Counter(),Counter(),Counter()
    conflicts=[]
    for row in results:
        k=(int(row['district']),int(row['ballot_number']))
        assert k not in actual
        actual.add(k)
        c=candidates[k]
        if (int(row['votes']),row['elected']=='1') != (c['votes'],c['elected_official']):
            conflicts.append((k,row,c['votes'],c['elected_official']))
        votes[c['contest_id']]+=int(row['votes'])
        elected[c['contest_id']]+=int(row['elected'])
    assert actual==set(candidates) and not conflicts, conflicts
    for k,r in cs.items():
        assert votes[k]==r['valid_votes'] and elected[k]==r['seats']
        assert r['valid_votes']+r['invalid_votes']==r['ballots_cast']<=r['registered_voters']
        for f in ('valid_votes','invalid_votes','ballots_cast','registered_voters'):
            types[r['electorate'],f]+=r[f]
    assert sum(elected.values())==57
    print('18 districts, 130 candidate results, 57 elected, 73 explicitly not elected')
    summary = json.loads((HERE/'source.json').read_text())['summary']
    nomination = Counter()
    for c in candidates.values():
        kind = cs[c['contest_id']]['electorate']
        for k in (kind,'total'):
            nomination[c['party_name_official'],k]+=c['votes']
            types[k,'candidate_count']+=1
            types[k,'elected_count']+=int(c['elected_official'])
    for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes'):
        types['total',k] = sum(types[g,k] for g in ('regional','plains','mountain'))
    for k,(reg,cast,pct,count,seats) in summary['rows'].items():
        assert [types[k,f] for f in ('registered_voters','ballots_cast','candidate_count','elected_count')]==[reg,cast,count,seats]
        assert (Decimal(cast*100)/reg).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(pct)
    printed_count = 0
    assert {p for p,k in nomination}==set(summary['nomination_votes'])
    for party,values in summary['nomination_votes'].items():
        for kind,v in zip(summary['nomination_votes_fields'],values):
            if v is not None:
                printed_count+=1
                assert nomination[party,kind]==v, (party,kind,v,nomination[party,kind])
    print(f'4 turnout summaries and {printed_count} expressly printed party vote totals match')
    for k in ('total','regional','plains','mountain'):
        # Valid/invalid here are calculated from candidate sums and actual cast, not printed in this summary.
        assert sum(nomination[p,k] for p in summary['nomination_votes'])==types[k,'valid_votes']
        print(k, types[k,'valid_votes'],types[k,'invalid_votes'])

if __name__=='__main__':
    pa=argparse.ArgumentParser()
    pa.add_argument('--pdf',type=Path)
    pa.add_argument('--book',type=Path)
    pa.add_argument('--build',action='store_true')
    args=pa.parse_args()
    if args.book:
        assert hashlib.sha256(args.book.read_bytes()).hexdigest()==json.loads((HERE/'source.json').read_text())['summary']['sha256']
    dest=HERE/'results.tsv'
    if args.build:
        results=extract(args.pdf)
        with dest.open('w',newline='') as f:
            w=csv.DictWriter(f,fieldnames=list(results[0]),delimiter='\t',lineterminator='\n')
            w.writeheader()
            w.writerows(results)
    with dest.open() as f:
        evidence=list(csv.DictReader(f,delimiter='\t'))
    if args.pdf:
        assert evidence==extract(args.pdf)
    verify(evidence)
