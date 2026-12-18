"""Read-only replay: python verify-layout-corrections.py <source directory>.

Inputs: published official nov.pdf, final.ods, main-{intake,plains,mountain}.json
and live-{intake,plains,mountain}.json. URLs and SHAs: layout-corrections.json
and assets/village-precincts/ paths in the main/live manifest. Requires PyMuPDF.
"""
from pathlib import Path
import sys, json, re, hashlib, zipfile
import xml.etree.ElementTree as ET
import fitz

base = Path(sys.argv[1])
j = json.loads(Path(__file__).with_name('layout-corrections.json').read_text())
def read(name, expected=None):
    b = (base/name).read_bytes()
    if expected: assert hashlib.sha256(b).hexdigest() == expected, name
    return b

pdf = fitz.open(stream=read('nov.pdf',j['sources']['nov.pdf']['sha256']), filetype='pdf')
assert len(pdf) == 20

def cell_y(n, label, x_min, x_max):
    return sorted(round((r.y0+r.y1)/2,2) for r in pdf[n-1].search_for(label)
                  if x_min <= (r.x0+r.x1)/2 <= x_max)
def rule(n,y,x):
    for obj in pdf[n-1].get_drawings():
        for it in obj['items']:
            if it[0]=='l':
                a,b=it[1:3]
                if (abs(a.y-y)<0.45 and abs(b.y-y)<0.45 and abs(min(a.x,b.x)-x)<0.5
                    and max(a.x,b.x)>788):
                    return
    raise AssertionError((n,y,x))

# p6: a full-width rule ends 0263 above BOTH 崇德 occurrences;
# the before/after rule starts one column later and falls between them.
rule(6,259.3,52); rule(6,413.4,83.9); rule(6,516.2,52)
prev, = cell_y(6,'0263',52,83.9); station, = cell_y(6,'0269',52,83.9)
a,b = cell_y(6,'崇德里',526,580)
assert prev<259.3<a<413.4<b<516.2 and 259.3<station<516.2

# p14-16: 1244 closes above the orphaned 後金 row; this row begins 1270
# before group continued on p15, and the p15 occurrence starts its after group,
# continued at page-top under the explicit 變更後 label on p16.
rule(14,241.1,83.9); rule(14,475.1,52); rule(15,348.4,83.9); rule(16,299.3,52)
st, = cell_y(14,'1244',52,83.9); orphan, = cell_y(14,'後金里',526,580)
target, = cell_y(15,'1270',52,83.9); after, = cell_y(15,'後金里',526,580)
assert st<475.1<orphan and 348.4<target and 348.4<after
assert len([y for y in cell_y(16,'變更後',83.9,126) if y<299.3])==1
assert [y for y in cell_y(16,'1274',52,83.9) if y>299.3]

# p3: 內興 row is below end of 0053 and above 0060’s before/after divider.
# 0061 has a separate after characteristic, with the plains/mountain row.
for y,x in [(278.6,52),(354.2,83.9),(402.1,52),(459.7,83.9),(520.2,52)]: rule(3,y,x)
p53, = cell_y(3,'0053',52,83.9); p60, = cell_y(3,'0060',52,83.9); p61, = cell_y(3,'0061',52,83.9)
x,y,z = cell_y(3,'內興里',526,580)
assert p53<278.6<x<354.2<p60+30<402.1<y<459.7<z<520.2
assert 278.6<p60<402.1 and 402.1<p61<520.2

from io import BytesIO
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
root = ET.fromstring(zipfile.ZipFile(BytesIO(read('final.ods',j['sources']['final.ods']['sha256']))).read('content.xml'))
table,=[a for a in root.iter(T+'table') if a.attrib[T+'name']=='高雄市']
final={}
for i,row in enumerate(table.iter(T+'table-row'),1):
    cols=[]
    for c in row:
        txt=' '.join(''.join(p.itertext()) for p in c if p.tag.endswith('}p')).strip()
        cols.extend([txt]*min(6,int(c.attrib.get(T+'number-columns-repeated',1))))
        if len(cols)>=6: break
    if len(cols)>=6 and re.fullmatch(r'[0-9]{4}',cols[1]):
        assert cols[1] not in final
        final[cols[1]]= (i,[int(cols[k].replace(',','')) for k in [4,5]])
assert len(final)==2089
assets={}
for b,sha in j['production'].items():
    raw=read('main-'+b+'.json',sha)
    assert raw==read('live-'+b+'.json')
    assets[b]=json.loads(raw)
controls=[]
for c in j['controls']:
    ballot,s=c['ballot'],c['station']
    r,=[r for r in assets[ballot]['stations'] if r['countyCode']=='64000' and r['station']==s]
    assert r['originalVillageLabel'].split('、')==c['villages']
    assert r['unitId'] is None and [r['sourceRow'],*r['continuationRows']]==c['rows']
    nums=[r['statistics'][f] for f in j['fieldOrder']]
    assert nums==c['statistics'] and nums[0]>=nums[1]==nums[2]+nums[3]
    assert sum(v[2] for v in r['votes'])==nums[2]
    i,values=final[s]
    assert nums[0]==values[['plains','mountain'].index(ballot)]
    controls.append([ballot,s,i,nums])
print(json.dumps({'scope_rows':3,'controls':controls,'new_vote_or_stat_cells':0,'allocations':0},ensure_ascii=False))
