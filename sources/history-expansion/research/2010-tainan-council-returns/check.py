"""Compare 2010 Tainan election book results and candidate proclamation with main.
Run at repo root; add --original <2010 election book PDF> to reproduce extraction.
"""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata

HERE = Path(__file__).resolve().parent
DISTRICT = dict(zip(
    ('一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八').split(),
    range(1,19)))


def text_pages(pdf, a, b):
    return unicodedata.normalize('NFKC',subprocess.check_output(
        ['pdftotext','-layout','-f',str(a),'-l',str(b),str(pdf),'-'],text=True)).split('\f')


def read_original(pdf):
    roster = []
    district, labels = 0, []
    for page, body in enumerate(text_pages(pdf, 541, 542), 541):
        for line in body.splitlines():
            if line.strip().startswith('二、'):
                break
            m = re.search(r'第([一二三四五六七八九十]+)選區',line)
            if m:
                labels.append(DISTRICT[m[1]])
            for n,name in re.findall(r'\((\d+)\)\s*([^()]+?)(?=\(\d+\)|$)',line):
                if int(n) == 1:
                    district += 1
                else:
                    assert roster and roster[-1]['number'] == int(n)-1
                assert district
                roster.append(dict(district=district,number=int(n),name=''.join(name.split()),
                                   pdf_page=page))
    assert labels == list(range(1,district+1)) == list(range(1,19))
    results = []
    for page, body in enumerate(text_pages(pdf, 53, 56), 53):
        for line in body.splitlines():
            m = re.fullmatch(r'\s*第\s*(\d+)\s*選區\s+(.*?)\s+(\d+)\s+([男女])\s+(\S+)\s+([\d,]+)\s+([\d.]+)%\s*',line)
            if m:
                d,name,n,g,party,v,pct=m.groups()
                results.append(dict(printed_district=int(d),ballot_number=int(n),name=''.join(name.split()),
                                    gender=g,printed_party=party,votes=int(v.replace(',','')),
                                    printed_vote_share=pct,pdf_page=page))
    return dict(proclamation=roster,results=results)


def norm_name(s):
    return unicodedata.normalize('NFKC',s)


def verify(data):
    h = json.loads(Path('assets/history-local-2010.json').read_text())
    cs = {r['contest_id']:r for r in h['contests'] if r['election_id']=='2010-council' and r['county_id']=='台南市'}
    existing = {(cs[r['contest_id']]['district_number'],int(r['ballot_number'])):r for r in h['candidacies'] if r['contest_id'] in cs}
    roster = {(r['district'],r['number']):r for r in data['proclamation']}
    assert set(roster)==set(existing), (len(roster),len(existing),set(existing)-set(roster))
    assert len(data['results']) == len(data['proclamation']) == len(existing)==130
    rn = {(r['number'],norm_name(r['name'])):k for k,r in roster.items()}
    assert len(rn)==130
    differences, seen = [], set()
    for r in data['results']:
        k=rn[r['ballot_number'],norm_name(r['name'])]
        assert k not in seen
        seen.add(k)
        cur=existing[k]
        if r['printed_district']!=k[0]:
            differences.append(('district',k,r['printed_district'],k[0]))
        party = '無黨籍及未經政黨推薦' if r['printed_party']=='無黨籍及其它' else r['printed_party']
        for f, a, b in [('name',norm_name(r['name']),norm_name(cur['candidate_name_official'])),
                        ('gender',r['gender'],cur['gender']),('votes',r['votes'],cur['votes']),
                        ('party',party,cur['party_name_official'])]:
            if a!=b:
                differences.append((f,k,a,b))
        expected = (Decimal(r['votes'])*100/Decimal(cs[cur['contest_id']]['valid_votes'])).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
        if Decimal(r['printed_vote_share']) != expected:
            differences.append(('vote_share',k,r['printed_vote_share'],str(expected)))
    assert seen==set(existing)
    assert differences == [('district',(18,i),17,18) for i in range(1,6)], differences
    corrected = json.loads((HERE/'source.json').read_text())['district_correction']
    assert corrected['district'] == 18 and corrected['electorate'] == 'mountain'
    assert {n for n,*_ in corrected['rows']} == set(range(1,6))
    for n,name,gender,party,votes,mark in corrected['rows']:
        r=existing[18,n]
        assert (r['candidate_name_official'],r['gender'],r['votes'],r['elected_official']) == (name,gender,votes,bool(mark))
        if party:
            assert r['party_name_official']==party
    print('Election-night Form 1-2 (visual transcription): five district-18 rows match')
    print('Candidate evidence:',len(seen),'districts:',len(cs), 'differences:',differences)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--original',type=Path)
    p.add_argument('--official-form',type=Path)
    p.add_argument('--build-evidence',action='store_true')
    args=p.parse_args()
    path=HERE/'evidence.json'
    if args.official_form:
        sha=json.loads((HERE/'source.json').read_text())['district_correction']['sha256']
        assert hashlib.sha256(args.official_form.read_bytes()).hexdigest()==sha
    if args.original:
        meta=json.loads((HERE/'source.json').read_text())
        assert hashlib.sha256(args.original.read_bytes()).hexdigest()==meta['sha256']
        parsed=read_original(args.original)
        if args.build_evidence:
            path.write_text(json.dumps(parsed,ensure_ascii=False,indent=2)+'\n')
        else:
            assert parsed==json.loads(path.read_text())
    verify(json.loads(path.read_text()))


if __name__=='__main__':
    main()
