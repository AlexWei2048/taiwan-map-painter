import concurrent.futures, gzip, hashlib, json, re, subprocess, urllib.request
from collections import Counter
from pathlib import Path
MAIN='68f9f6611d96f327d655aac660de6309f74dd646'
HEAD='3a010f50a593d26e5b0588dd3ef69e74a35f6062'
RAW='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
PAGES='https://alexwei2048.github.io/taiwan-map-painter/'
FILES={'current':RAW+MAIN+'/assets/village-history/changes-202511-202604.json','public':PAGES+'assets/village-history/changes-202511-202604.json?verify=838-'+MAIN,'research':RAW+HEAD+'/sources/history-expansion/research/2026-june-nlsc-new-taipei-kaohsiung-village-boundary-revisions/official-survey-revision-register.json','original':RAW+MAIN+'/sources/villages/raw/2026/boundary-review/nlsc-2026-06.pdf.gz'}
def download(item):
 name,url=item
 b=urllib.request.urlopen(url,timeout=18).read()
 return name,b
with concurrent.futures.ThreadPoolExecutor() as ex:
 d=dict(ex.map(download,FILES.items()))
assert d['current']==d['public']
pdf=gzip.decompress(d['original'])
assert hashlib.sha256(pdf).hexdigest()=='be6fbcad6fb1106d57bc0cd19ae03a93e9f622d3c29bab01715521eac7c0b89b'
Path('june.pdf').write_bytes(pdf)
s=json.loads(d['current']); r=json.loads(d['research'])
pages=subprocess.check_output(['pdftotext','-layout','june.pdf','-'],text=True).split('\f')
raw=[(i,c) for i,v in enumerate(pages,1) for c in re.findall(r'\b(?:64|65)\d{9}\b',v)]
assert raw == [(x['sourcePhysicalPage'],x['villageOfficialCode']) for x in r]
assert [sum(i==j for i,c in raw) for j in (1,2)]==[33,27]
rows={x['serial']:x for x in s['records'] if x['release']=='2026-06'}
fields={'page':'sourcePhysicalPage','county':'countyOfficial','town':'townOfficial','townCode':'townOfficialCode','name':'villageOfficial','nlscCode':'villageOfficialCode','surveyDate':'surveyRevisionDate','action':'publishedSurveyAction','label2024':'existing2024PrecinctReportingUnit'}
assert len(rows)==len(r)==60 and len({v['nlscCode'] for v in rows.values()})==60
for x in r:
 y=rows[x['sourceOfficialRow']]
 assert all(y[k]==x[j] for k,j in fields.items())
 assert y['legalEventDate'] is None
 assert x['individualLegalEffectiveDateVerified'] is False and x['exactLegalBoundaryGeometryVerified'] is False and x['canTransferVotes'] is False
assert s['geometryCertified'] is False and s['allowVoteAllocation'] is False
print(json.dumps(dict(total=len(s['records']),checked=60,fieldComparisons=60*len(fields),county=dict(Counter(x['county'] for x in rows.values())),publicSha256=hashlib.sha256(d['public']).hexdigest(),archiveSha256=hashlib.sha256(pdf).hexdigest(),legalEventDateAdded=0),ensure_ascii=False))
