"""Read-only. Usage: python verify-linbian-report-scope.py <download directory>.

Filenames/URLs in linbian-report-scope.json. Also download pinned and Pages
assets/village-precincts/ files as main-<name> and live-<name>. Uses pdftotext.
"""
from pathlib import Path
import hashlib,json,re,subprocess,sys,zipfile
from io import BytesIO
import xml.etree.ElementTree as ET
d=Path(sys.argv[1])
e=json.loads(Path(__file__).with_name('linbian-report-scope.json').read_text())
def read(n,sha=None):
    b=(d/n).read_bytes()
    if sha: assert hashlib.sha256(b).hexdigest()==sha,n
    return b
assert e['fieldOrder']==['registered_voters','ballots_cast','valid_votes','invalid_votes']
def source(n): return read(n,e['sources'][n]['sha256'])
def text(n,page1,page2=None):
    return subprocess.check_output(['pdftotext','-layout','-f',str(page1),'-l',str(page2 or page1),'-','-'],input=source(n)).decode()
p=text('notice.pdf',48)
assert re.search(r'崎峯村\s+全村\s+平原\s*\n第\s+0604',p)
assert re.search(r'0605\s+投開票所[^\n]*?崎峯村\s+全村\s+山原\s+\(0604\s*山\)',p)

T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
xml=ET.fromstring(zipfile.ZipFile(BytesIO(source('notice-odt'))).read('content.xml'))
t=next(xml.iter(T+'table'))
r=list(t.iter(T+'table-row'))
for ix,station,expected in [
    (624,'0604',['崎峯村','全村','平原','']),
    (625,'0605',['水利村崎峯村','1-7全村','平原及山原山原','崎峯村山原(0604山)']),
    (626,'0606',['水利村','8-14','平原及山原',''])]:
    a=[''.join(c.itertext()).strip() for c in r[ix]]
    assert station in a[0] and a[5:9]==expected,(ix,a[5:9])

q=json.loads(source('query'))
qscope=[(li['liName'],t['tboxNo']) for dept in q['depts'] for li in dept['lis'] for t in li['tboxs'] if t['tboxNo'] in ('0604','0605','0606')]
assert sorted(qscope)==[('崎峯村','0604'),('水利村','0606')],qscope

files={}
for n,h in e['production'].items():
    b=read('main-'+n,h)
    assert read('live-'+n)==b
    files[n]=json.loads(b)
m=files['2026-council-mountain.json']
rows={r['station']:r for r in m['stations'] if r['contestId']=='council:10013:13' and r['townOfficial']=='林邊鄉'}
assert sorted(rows)==[str(i).zfill(4) for i in range(593,610)]
def numbers(s):
    return [int(i.replace(',','')) for i in s.split()[:-1]]
a=text('returns.pdf',146)
b=text('returns.pdf',147)
assert '第13選舉區' in a and '118' in a and '第13選舉區' in b and '119' in b
assert '水利村、   0605' in b and '崎峰村' in b
tn, = [l for l in a.splitlines() if re.match(r'^林邊鄉\s+\d',l)]
tn=numbers(tn.removeprefix('林邊鄉'))
town_fields=[tn[8],tn[4],tn[2],tn[3]]
assert town_fields==e['controls']['town']['statistics'] and tn[:2]==e['controls']['town']['candidateVotesByNumber']
cnt=text('town-electors',1)
line,=[l for l in cnt.splitlines() if re.match(r'^\s*林邊鄉\s+\d',l)]
cols=[int(w.replace(',','')) for w in line.split()[1:] if w!='-']
assert '山地原住民' in cnt and [cols[12],cols[15]]==[51,64]
pl=text('returns.pdf',115)
row,=[l for l in pl.splitlines() if re.search(r'崎峯村\s+0604\s+',l)]
v=numbers(re.split(r'\s0604\s+',row)[1])
assert '第8選舉區' in pl and v[:1]==[2] and [v[7],v[3],v[1],v[2]]==[3,2,2,0]

stats=[0]*4
votes=[0]*2
for s,r in sorted(rows.items()):
    line,=[line for line in (a+b).splitlines() if re.search(r'\s'+s+r'\s+\d',line)]
    v=numbers(re.split(r'\s'+s+r'\s+',line)[1])
    field=[v[8],v[4],v[2],v[3]]
    pv=[x[2] for x in sorted(r['votes'],key=lambda x:x[1])]
    assert pv==v[:2] and field==[r['statistics'][k] for k in e['fieldOrder']],s
    assert sum(pv)==field[2] and field[0]>=field[1]==field[2]+field[3],s
    assert r['unitId'] is None,s
    stats=[n+m for n,m in zip(stats,field)]
    votes=[n+m for n,m in zip(votes,pv)]
assert stats==town_fields and votes==tn[:2]
for x,word in [('0604','崎峯村'),('0605','水利村、崎峰村'),('0606','水利村')]:
    assert rows[x]['originalVillageLabel']==word
assert [rows['0604']['statistics'][k] for k in e['fieldOrder']]==[0,0,0,0]
grp=[rows[s] for s in ('0605','0606')]
assert [sum(r['statistics'][k] for r in grp) for k in e['fieldOrder']]==[28,22,20,2]
assert [sum(v[2] for r in grp for v in r['votes'] if v[1]==i) for i in (1,2)]==[1,19]
print('17 stations, 34 candidate cells and 68 statistics match the county PDF and online main; original group 28/22/20/2; query discrepancy retained, no allocations.')
