"""Verify the Taipei election commission's 2010 results against the project.
Run from the repository root; --originals also re-extracts the two source PDFs.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import re
import subprocess
import unicodedata

HERE = Path(__file__).resolve().parent
FIELDS = ('valid_votes','invalid_votes','ballots_cast','registered_voters')


def extract_pdf(path, *args):
    return subprocess.check_output(['pdftotext','-layout',*args,str(path),'-'], text=True)


def compact_rows(text):
    district = 0
    groups = defaultdict(list)
    for page, body in enumerate(text.split('\f'),1):
        if not body.strip():
            continue
        if '行政區別' in body:
            district += 1
            labels = []
        data = []
        for line in body.splitlines():
            m = re.fullmatch(r'\s*(總\s*計|[\u3400-\u9fff]+區)?\s*((?:[\d,.]+\s+)*[\d,.]+)\s*',line)
            if m:
                data.append((m[1],m[2].replace(',','').split()))
        if '行政區別' in body:
            data = [x for x in data if x[0]]
            labels = [re.sub(r'\s','',x[0]) for x in data]
            assert labels and labels[0] == '總計'
            groups[district] = [dict(district=district,town_official=x,pdf_pages=[],cells=[]) for x in labels]
        else:
            data = data[-len(labels):]
            assert not any(x[0] for x in data)
        assert len(data) == len(labels)
        for row, (_, ns) in zip(groups[district], data):
            row['pdf_pages'].append(page)
            row['cells'].extend(ns)
    out = []
    for rows in groups.values():
        for row in rows:
            cells = row.pop('cells')
            assert re.fullmatch(r'\d+\.\d{2}',cells[-1])
            vv = list(map(int,cells[:-8]))
            a,b,c,d,e,f,g = map(int,cells[-8:-1])
            assert sum(vv) == a and a+b == c and c+d == e and e+f == g
            row.update(votes=vv,totals=dict(zip(FIELDS,(a,b,c,g))),printed_turnout_pct=cells[-1])
            out.append(row)
    assert district == 8
    return out


def roster_rows(text):
    out = []
    district = None
    for page, body in enumerate(text.split('\f'), 2):
        for line in body.splitlines():
            name_row = re.search(r'(\d+)\s+(\d+)\s+([^0-9()]+?)\s*\(\s*([男女])\s*\)\s*(.*?)\s*([\d,]+)\s*$',line)
            if not name_row:
                continue
            rank, num, name, gender, party, votes = name_row.groups()
            prefix = line[:name_row.start()]
            m = re.search(r'第\s*(\d+)\s*選\s*舉\s*區',prefix)
            if m:
                district = int(m[1])
            out.append(dict(district=district,ballot_number=int(num),pdf_page=page,
               rank=int(rank),name=''.join(name.split()),gender=gender,party_printed=''.join(party.split()) or None,
               votes=int(votes.replace(',','')),mark=next((x for x in prefix if x in '◎●○'),None)))
    return out


def canon(s):
    return unicodedata.normalize('NFKC',s).replace('・','·').replace('．','·')


def verify(bundle):
    hist = json.loads(Path('assets/history-local-2010.json').read_text())
    contests = {r['district_number']:r for r in hist['contests'] if r['election_id']=='2010-council' and r['county_id']=='台北市'}
    inverse = {r['contest_id']:d for d,r in contests.items()}
    candidates = {(inverse[r['contest_id']],int(r['ballot_number'])):r for r in hist['candidacies'] if r['contest_id'] in inverse}
    votes = json.loads(Path('assets/history-council-town-2010.json').read_text())
    votes = {(inverse[c['contest_id']], r['town_official'], int(r['ballot_number'])):r['votes'] for c in votes['contests'] if c['contest_id'] in inverse for r in c['rows']}
    profiles = json.loads(Path('sources/history-council-town-profiles-2010.json').read_text())
    profiles = {(inverse[c['contest_id']],r['official_town']):{f:r[f] for f in FIELDS} for c in profiles['contests'] if c['contest_id'] in inverse for r in c['town_profiles']}
    obs_p,obs_t,obs_v,obs_d = {},{},{},{}
    for row in bundle['town_returns']:
        d,t = row['district'],row['town_official']
        ns = sorted(n for dn,n in candidates if dn == d)
        assert len(ns) == len(row['votes'])
        if t == '總計':
            obs_t[d] = row['totals']
            obs_d.update({(d,n):v for n,v in zip(ns,row['votes'])})
        else:
            obs_p[d,t] = row['totals']
            obs_v.update({(d,t,n):v for n,v in zip(ns,row['votes'])})
    assert obs_p == profiles, [(k,v,profiles.get(k)) for k,v in obs_p.items() if profiles.get(k)!=v]
    assert obs_v == votes, [(k,v,votes.get(k)) for k,v in obs_v.items() if votes.get(k)!=v][:20]
    assert obs_t == {d:{f:r[f] for f in FIELDS} for d,r in contests.items()}
    assert obs_d == {k:r['votes'] for k,r in candidates.items()}
    for (d,n),dist_vote in obs_d.items():
        assert dist_vote == sum(v for (dd,_,nn),v in obs_v.items() if dd==d and nn==n)
    for d,dist_p in obs_t.items():
        assert all(dist_p[f] == sum(p[f] for (dd,_),p in obs_p.items() if dd==d) for f in FIELDS)
    seen = set()
    variants = {}
    for r in bundle['roster']:
        k = r['district'],r['ballot_number']
        assert k not in seen
        seen.add(k)
        c = candidates[k]
        assert (r['votes'],r['gender'],bool(r['mark'])) == (c['votes'],c['gender'],c['elected_official']), (r,c)
        assert (r['party_printed'] or '無黨籍及未經政黨推薦') == c['party_name_official'], (r,c)
        if canon(r['name']) != canon(c['candidate_name_official']):
            variants[k] = (r['name'],c['candidate_name_official'])
    assert seen == set(candidates)
    assert variants == {(4,9): ('黃向\ue771','黃向羣')}, variants
    assert (len(seen),len(obs_t),len(obs_p),len(obs_v)) == (103,8,36,296)
    assert sum(bool(r['mark']) for r in bundle['roster']) == 62
    assert sum(bool(r['party_printed']) for r in bundle['roster']) == 84
    print('One PDF private-use glyph corroborated visually on PDF page 4:', variants)
    print('Candidate rows',len(seen),'printed nominations',sum(bool(r['party_printed']) for r in bundle['roster']),
          'districts',len(obs_t),'town profile rows',len(obs_p),'town vote rows',len(obs_v))


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--originals',type=Path)
    parser.add_argument('--build-evidence',action='store_true')
    args=parser.parse_args()
    path=HERE/'evidence.json'
    if args.originals:
        for filename, info in json.loads((HERE/'sources.json').read_text()).items():
            assert hashlib.sha256((args.originals/filename).read_bytes()).hexdigest() == info['sha256']
        recreated=dict(town_returns=compact_rows(extract_pdf(args.originals/'compact.pdf')),
                        roster=roster_rows(extract_pdf(args.originals/'full.pdf','-f','2','-l','6')))
        if args.build_evidence:
            path.write_text(json.dumps(recreated,ensure_ascii=False,indent=2)+'\n')
        else:
            assert recreated == json.loads(path.read_text())
    verify(json.loads(path.read_text()))


if __name__ == '__main__':
    main()
