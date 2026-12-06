"""Reproduce New Taipei City town totals from the election commission ZIP.
Run at repo root. Optional --originals takes the downloaded ZIP file.
"""
from collections import defaultdict
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import zipfile

HERE = Path(__file__).resolve().parent
FIELDS = ('valid_votes','invalid_votes','ballots_cast','registered_voters')
HEAD = re.compile(r'新北市第1屆(?:(?P<kind>區域|平地原住民|山地原住民)議員選舉第(?P<district>\d+)選舉區|市長選舉)候選人在(?P<town>\S+區)各投開票所')


def parse(zip_path, info):
    assert hashlib.sha256(zip_path.read_bytes()).hexdigest() == info['zip_sha256']
    rows = []
    with zipfile.ZipFile(zip_path) as z:
        for number in range(1,30):
            member = f'{number}.pdf'
            pdf = z.read(member)
            assert hashlib.sha256(pdf).hexdigest() == info['pdf_sha256'][member]
            txt = subprocess.check_output(['pdftotext','-layout','-','-'],input=pdf).decode()
            groups = defaultdict(list)
            for page, body in enumerate(txt.split('\f'),1):
                m = HEAD.search(body)
                if not m:
                    continue
                key = ('council' if m['district'] else 'mayor', int(m['district'] or 1), m['town'])
                for line in body.splitlines():
                    total = re.fullmatch(r'\s*總\s*計\s+([\d,.\s]+)',line)
                    if total:
                        groups[key].append((page,total[1].replace(',','').split()))
            assert len(groups) == 4, (member,groups)
            for (office,district,town), blocks in groups.items():
                pages, values = zip(*blocks)
                assert len(pages) in (1,2)
                if len(pages)==2:
                    assert pages[-1] == pages[0]+1
                cells = sum(values,[])
                assert all(c.isdigit() for c in cells[:-1]), (member,blocks)
                assert re.fullmatch(r'\d+\.\d{2}',cells[-1]), (member,blocks)
                votes = list(map(int,cells[:-8]))
                a,b,c,d,e,f,g = map(int,cells[-8:-1])
                assert sum(votes)==a and a+b==c and c+d==e and e+f==g, (member,blocks)
                rows.append(dict(office=office,district=district,town_official=town,pdf=member,
                                 pdf_pages=list(pages),votes=votes,totals=dict(zip(FIELDS,(a,b,c,g))),
                                 printed_turnout_pct=cells[-1]))
    return rows


def verify(rows):
    hist=json.loads(Path('assets/history-local-2010.json').read_text())
    contests={(r['election_id'].split('-')[-1],r['district_number']):r for r in hist['contests'] if r['county_id']=='新北市'}
    inverse={r['contest_id']:k for k,r in contests.items()}
    cands=defaultdict(dict)
    for r in hist['candidacies']:
        if r['contest_id'] in inverse:
            cands[inverse[r['contest_id']]][int(r['ballot_number'])]=r['votes']
    t=json.loads(Path('assets/history-council-town-2010.json').read_text())
    tprof=json.loads(Path('sources/history-council-town-profiles-2010.json').read_text())
    town_map={r['official_town']:r['town'] for c in tprof['contests'] if c['contest_id'] in inverse for r in c['town_profiles']}
    p0={(*inverse[c['contest_id']],r['official_town']):{f:r[f] for f in FIELDS}
        for c in tprof['contests'] if c['contest_id'] in inverse for r in c['town_profiles']}
    v0={(*inverse[c['contest_id']],r['town_official'],int(r['ballot_number'])):r['votes']
        for c in t['contests'] if c['contest_id'] in inverse for r in c['rows']}
    reverse={v:k for k,v in town_map.items()}
    p0.update({('mayor',1,reverse[r['town']]):{f:r[f] for f in FIELDS}
                for r in hist['townProfiles'] if r['office']=='mayor' and r['county']=='新北市'})
    v0.update({('mayor',1,reverse[r['town']],int(r['number'])):r['votes']
                for r in hist['rows'] if r['type']=='mayor' and r['county']=='新北市' and r['level']=='town'})
    v,p = {},{}
    vv=defaultdict(lambda:defaultdict(int))
    pp=defaultdict(lambda:defaultdict(int))
    for row in rows:
        k=row['office'],row['district']
        kt=(*k,row['town_official'])
        assert kt not in p
        p[kt]=row['totals']
        assert len(row['votes']) == len(cands[k]), (kt,row['votes'],cands[k])
        for n,val in zip(sorted(cands[k]),row['votes']):
            v[(*kt,n)]=val
            vv[k][n]+=val
        for f in FIELDS:
            pp[k][f]+=row['totals'][f]
    assert p==p0, [(k,p.get(k),p0.get(k)) for k in set(p)|set(p0) if p.get(k)!=p0.get(k)]
    assert v==v0, [(k,v.get(k),v0.get(k)) for k in set(v)|set(v0) if v.get(k)!=v0.get(k)][:30]
    assert vv==cands
    assert pp=={k:{f:r[f] for f in FIELDS} for k,r in contests.items()}
    for office in ['council','mayor']:
        print(office,'district totals',sum(k[0]==office for k in pp),
             'candidate totals',sum(len(vv[k]) for k in vv if k[0]==office),
             'town profiles',sum(k[0]==office for k in p),'town vote cells',sum(k[0]==office for k in v))


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--originals',type=Path)
    ap.add_argument('--build-evidence',action='store_true')
    args=ap.parse_args()
    out=HERE/'evidence.json'
    info=json.loads((HERE/'sources.json').read_text())
    if args.originals:
        originals=parse(args.originals,info)
        if args.build_evidence:
            out.write_text(json.dumps(originals,ensure_ascii=False,indent=2)+'\n')
        else:
            assert originals==json.loads(out.read_text())
    verify(json.loads(out.read_text()))


if __name__=='__main__':
    main()
