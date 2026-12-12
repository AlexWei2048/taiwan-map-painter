"""python verify.py scope.odt scope.pdf PR_CSV_DIRECTORY OUT_DIRECTORY"""
import sys, hashlib, zipfile, re, csv, unicodedata, subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from collections import defaultdict, Counter
odt,pdf,source,out=sys.argv[1:]
out=Path(out);out.mkdir(exist_ok=True)
source=Path(source)
def digest(f): return hashlib.sha256(Path(f).read_bytes()).hexdigest()
assert digest(odt)=='0c7d879b9a875647ca8adc69d5cef1fd0deef9d246f4d96fbf34bd81d2f515e0'
assert digest(pdf)=='6dea64b8d18cc33054a44255a1f476a16e36122b15e36f6aa4039f659d1ace8b'
def norm(x): return ''.join(unicodedata.normalize('NFKC',x).split())
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
X='{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
def element_text(e):
    if e.tag==X+'line-break': return '\n'
    if e.tag==X+'s': return ' '*int(e.get(X+'c','1'))
    return (e.text or '')+''.join(element_text(c)+(c.tail or '') for c in e)
pdfpages={}
for p,txt in enumerate(subprocess.check_output(['pdftotext','-layout',pdf,'-'],text=True).split('\f'),1):
    for s in re.findall(r'第\s*(\d{4})\s*投開票所',txt):
        assert s not in pdfpages,s
        pdfpages[s]=p
tree=ET.fromstring(zipfile.ZipFile(odt).read('content.xml'))
rows={}; n_owners=defaultdict(lambda:defaultdict(list))
for i,row in enumerate(tree.iter(T+'table-row'),1):
    a=['\n'.join(element_text(p) for p in c).strip() for c in row]
    m=re.fullmatch(r'屏東縣(.+?)第(\d{4})投開票所',norm(a[0]))
    if not m: continue
    town,s=m.groups()
    assert len(a)==9 and s not in rows
    vill,neigh=a[3:5]; assert vill and neigh
    ns=norm(neigh).replace('、',',').replace('~','-')
    nums=[]
    if ns not in {'全里','全村'}:
        for token in ns.split(','):
            p=[int(x) for x in token.split('-')]
            assert 1<=len(p)<=2 and 1<=p[0]<=p[-1],(s,ns)
            nums.extend(range(p[0],p[-1]+1))
        assert len(nums)==len(set(nums)),(s,ns)
        for n in nums: n_owners[town,vill][n].append(s)
    rows[s]=dict(election_date='2026-11-28',county_code='10013',station=s,historical_town=town,
        general_village_original=vill,general_neighborhoods_original=neigh,
        general_neighborhoods_expanded=';'.join(map(str,nums)),
        scope_type='general_elector_nominal_only_whole_village' if not nums else 'general_elector_nominal_neighborhoods',
        source_odt_row=i,source_pdf_page_station_number=pdfpages[s])
assert set(rows)==set(pdfpages)=={f'{i:04}' for i in range(1,741)}
assert len({r['historical_town'] for r in rows.values()})==33
assert len({(r['historical_town'],r['general_village_original']) for r in rows.values()})==443
def load(paths):
    r=[]
    for path in paths:
        with path.open(encoding='utf-8') as f:r+=list(csv.DictReader(f))
    assert len(r)==740
    return r
diff=[]; nchecks={}
for kind,prefix in [('magistrate','679'),('township','680'),('regional','681-regional'),('plains','681-plains'),('mountain','681-mountain')]:
    paths=sorted(source.glob(prefix+('-precincts-*.csv' if prefix in ('679','680') else '.csv')))
    result=load(paths)
    same=0;keys=set()
    for r in result:
        s=r.get('station_code') or r['station']; a=rows[s]
        assert s not in keys;keys.add(s)
        town=r.get('town_raw') or r['historical_town']
        b=r.get('village_raw') or r['reported_scope']
        sp=r.get('pdf_page') or r['source_pdf_pages']
        if norm(town)==norm(a['historical_town']) and norm(b)==norm(a['general_village_original']):
            same+=1
        else:
            diff.append(dict(station=s,ballot=kind,notice_town=a['historical_town'],notice_general_village=a['general_village_original'],
                reported_town=town,reported_scope=b,notice_odt_row=a['source_odt_row'],return_pdf_pages=sp,
                status='separate_ballot_scope_no_transfer' if kind in ('plains','mountain') else 'inspect_literal_or_scope_difference'))
        assert norm(town)==norm(a['historical_town']),(kind,s,town,a)
    nchecks[kind]=same
    assert set(rows)==keys
def save(name,recs):
    with (out/name).open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(recs[0]),lineterminator='\n');w.writeheader();w.writerows(recs)
overlaps=[]
for (t,v),d in sorted(n_owners.items()):
    for n,ss in sorted(d.items()):
        if len(ss)>1:
            overlaps.append(dict(town=t,village=v,neighbor=n,stations=';'.join(ss),status='retain_overlapping_announcement_scopes_no_rectification'))
print('village exact after typography normalization',nchecks)
print('neighbor explicit listed',sum(len(q) for d in n_owners.values() for q in d.values()),'whole-label rows',sum(not v['general_neighborhoods_expanded'] for v in rows.values()),'overlap',len(overlaps))
print('non-indigenous comparisons',Counter(r['station'] for r in diff if r['ballot'] in ('magistrate','township','regional')))
print('overlap details',overlaps[:15])
save('general-neighborhoods.csv',list(rows.values()))
save('scope-differences.csv',diff)
if overlaps: save('neighborhood-overlaps.csv',overlaps)
assert nchecks=={'magistrate':740,'township':740,'regional':740,'plains':697,'mountain':719}
assert len(diff)==64 and not overlaps
assert sum(len(q) for d in n_owners.values() for q in d.values())==4303
whole={(r['historical_town'],r['general_village_original']) for r in rows.values() if not r['general_neighborhoods_expanded']}
assert len(whole)==241 and not (whole & n_owners.keys())
assert len(n_owners)==202
