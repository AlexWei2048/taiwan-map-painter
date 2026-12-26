"""Rebuild privacy-safe neighborhood evidence. Uses only official page headings."""
import argparse, hashlib, json, re, subprocess
from collections import defaultdict
from pathlib import Path

PAT = re.compile(r'調整([前後])\s+省市縣市[：:]\s*高雄市\s+鄉鎮市區[：:]\s*([^\s]+)\s+村里[：:]\s*([^\s]+)\s+鄰[：:]\s*([0-9]{1,3})\s*鄰')
DATASETS = ('2024-president', '2026-mayor', '2026-council')
TARGET = Path(__file__).with_name('zuoying-relations.json')

def read(path):
    return json.loads(path.read_text())

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def extract(path, expected_town):
    txt = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], stderr=subprocess.DEVNULL).decode()
    pages = [p for p in txt.split('\f') if p.strip()]
    assert len(pages) == int(re.search(r'^Pages:\s*(\d+)', subprocess.check_output(['pdfinfo',str(path)], text=True), re.M)[1]), path
    groups = defaultdict(list)
    for num, page in enumerate(pages, 1):
        assert re.search(r'調整日期[：:]\s*115\s*年\s*7\s*月\s*1\s*日', page), (path.name, num, 'date')
        h = PAT.findall(page)
        assert len(h) >= 2 and len(h) % 2 == 0, (path.name, num, 'missing headings')
        for a, b in zip(h[::2], h[1::2]):
            assert a[0]=='前' and b[0]=='後' and a[1]==b[1]==expected_town, (path.name,num)
            groups[(a[2],a[3].zfill(3),b[2],b[3].zfill(3))].append(num)
    return len(pages), groups

def build(root, spec):
    sources, relations = [], defaultdict(lambda: defaultdict(set))
    for src in spec['documents']:
        path = root / src['file']
        if 'transcribedPageRanges' in src:
            pages = int(re.search(r'^Pages:\s*(\d+)', subprocess.check_output(['pdfinfo', str(path)], text=True), re.M)[1])
            seen_pages = set()
            groups = defaultdict(list)
            for first, last, old, old_no, new, new_no in src['transcribedPageRanges']:
                pp = set(range(first,last+1))
                assert pp and not pp & seen_pages and first>=1 and last<=pages
                seen_pages |= pp
                assert re.fullmatch(r'[0-9]{3}',old_no) and re.fullmatch(r'[0-9]{3}',new_no)
                groups[old,old_no,new,new_no].extend(sorted(pp))
            excluded = {x['page'] for x in src.get('nonDataPages', [])}
            assert not excluded & seen_pages
            assert seen_pages | excluded == set(range(1,pages+1))
        else:
            pages, groups = extract(path, src['town'])
        if 'sha256' in src:
            assert digest(path)==src['sha256']
        sources.append({**src,'sha256':digest(path),'physicalPages':pages,'relations':len(groups)})
        for key, pp in groups.items():
            relations[(src['town'],)+key][src['file']].update(pp)
    depts={t['deptName']:t for t in read(root/'cec.json')['depts']}
    ranges={}
    def scope(t):
        if t not in ranges:
            ranges[t]= {'old':set(),'new':set(),'pairs':0}
        return ranges[t]
    records=[]
    for (t,a,b,c,d),loc in sorted(relations.items()):
        r=scope(t); r['old'].add(a); r['new'].add(c); r['pairs']+=1
        records.append([t,a,b,c,d,{k:sorted(v) for k,v in sorted(loc.items())}])
    retain=[]
    for name in DATASETS:
        prod=read(root/f'base-{name}.json')
        live=read(root/f'live-{name}.json')
        lookup={u['id']:u for u in live['units']}
        seen=set()
        for u in prod['units']:
            t, v=u['townOfficial'],u['nameOfficial']
            side='old' if name.startswith('2024') else 'new'
            if t not in ranges or v not in ranges[t][side]: continue
            assert (t,v) not in seen,(name,t,v)
            seen.add((t,v))
            s=u['statistics']; votes=u['votes']
            assert sum(n for _,n in votes)==s['valid_votes']
            assert s['valid_votes']+s['invalid_votes']==s['ballots_cast']<=s['registered_voters']
            assert lookup[u['id']]['statistics']==s and lookup[u['id']]['votes']==votes
            d=depts[t]; code=None
            if side=='new':
                code,=[l['liCode'] for l in d['lis'] if l['liName']==v]
                assert u['cecVillageId']==code and u['cecTownId']==d['deptCode'],(name,t,v)
            # Point to existing returns without re-exporting their vote counts.
            retain.append({'dataset':name,'date':prod['electionDate'],'id':u['id'],'town':t,'village':v,'cecVillageId':code})
        expected={(t,v) for t,r in ranges.items() for v in r[side]}
        assert expected==seen,(name,expected-seen)
    return {**spec,'documents':sources,'cecRosterSha256':digest(root/'cec.json'),
            'relationColumns':['town','oldVillage','oldNeighbor','newVillage','newNeighbor','physicalPagesByFile'],
            'relations':records,'existingReturnsCrossChecked':retain}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('evidence_dir', type=Path)
    p.add_argument('--build-from',type=Path)
    a=p.parse_args()
    spec=read(a.build_from or TARGET)
    data=build(a.evidence_dir,{k:v for k,v in spec.items() if k not in ('cecRosterSha256','relationColumns','relations','existingReturnsCrossChecked')})
    if a.build_from:
        TARGET.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    else:
        assert data==spec
    print(len(data['documents']),sum(v['physicalPages'] for v in data['documents']),len(data['relations']),len(data['existingReturnsCrossChecked']))
