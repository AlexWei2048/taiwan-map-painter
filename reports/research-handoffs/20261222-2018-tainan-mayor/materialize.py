"""Build strict website table candidate from a hash-pinned two-source crosscheck."""
from pathlib import Path
import hashlib,json,sys
from opencc import OpenCC
from urllib.parse import quote
root=Path(sys.argv[1]); raw=Path('verified.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='88804d4e370d155205d72714b48e57ffc79523eb2dfbcc9608519621aafca3de'
d=json.loads(raw);f=json.loads((root/'assets/history-local-2018.json').read_bytes());cc=OpenCC('t2s')
cand=sorted([c for c in f['candidacies'] if c['contest_id']=='2018-mayor:台南市:regional:台南市'],key=lambda x:int(x['ballot_number']))
assert [c['candidate_name_official'] for c in cand]==d['candidateOrder'] and [q[2] for q in d['printedNameVariants']]==[614,615,619,620,662,1322]
c=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in cand]
u=[]
for x in d['villages']:
 values=x['values'];assert len(values)==10; orig=x['sourceCode'];tid=x['townCode'];assert orig[:2]=='67' and orig[2:7]=='00000' and tid[5:]==orig[7:10] and len(orig)==14
 official=x['officialName'];label=cc.convert(official).replace('臺','台');gid=tid+orig[-4:];assert len(gid)==12
 u.append(dict(id='2018-mayor:'+gid,county='台南市',countyOfficial='臺南市',countyCode='67000',town=x['town'],townOfficial=x['townOfficial'],townCode=tid,name=label,nameOfficial=official,sourceCode=gid,originalReportingCode=orig,districtCode='00',unitType='village',statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),values[6:])),votes=[[a['id'],v] for a,v in zip(c,values[:6])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_village_record'))
assert len(u)==len({x['sourceCode'] for x in u})==649
archive='votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市市長/'
sources=[dict(url='https://data.cec.gov.tw/'+quote('選舉資料庫/votedata.zip'),sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=archive+n+'.csv',sha256=h) for n,h in d['nationalMemberHashes'].items()]),dict(**d['originalPDF'],access='record',delivery='official_precinct_printed_name_and_integer_replay')]
r=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='67000',county='台南市',candidates=c,units=u,provenance=sources,verification=dict(cec=dict(status='record',delivery='two_official_documents_numeric_equality_pdf_text_glyph_variants_preserved'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
Path('67000.proposed.json').write_text(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n')
