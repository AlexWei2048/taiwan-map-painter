"""Read-only: python replay-yangmei-intake.py OFFICIAL_1993_SHARD.json"""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import hashlib,json,sys
p=Path(__file__).resolve().parent
e=json.loads((p/'evidence.json').read_text())
profile=next(x for x in e['taoyuan_local'] if x['date']=='1993-11-27')
ods=p/'raw/yangmei.ods'
assert hashlib.sha256(ods.read_bytes()).hexdigest()==profile['publication']['attachment_sha256']
table='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
office='{urn:oasis:names:tc:opendocument:xmlns:office:1.0}'
with ZipFile(ods) as z:root=ET.fromstring(z.read('content.xml'))
s,=[t for t in root.iter(table+'table') if t.attrib.get(table+'name')=='市長選舉概況']
rows=s.findall(table+'table-row')
assert '已領未投票數' in ''.join(rows[3].itertext())
assert 'Num. of Abandon Vote' in ''.join(rows[5][11].itertext())
assert '第十二屆' in ''.join(rows[7][0].itertext()) and '補選' not in ''.join(rows[7][0].itertext())
def n(i):return int(rows[7][i].attrib[office+'value'])
assert [n(i) for i in (1,2,3)]==[82,11,27]
raw=[n(i) for i in (4,8,9,10)]
assert raw==[64298,45706,44648,1058] and raw[1]==sum(raw[2:])
shard=json.loads(Path(sys.argv[1]).read_text())
assert shard['year']==1993
idx,x=[(i,r) for i,r in enumerate(shard['townProfiles']) if (r['office'],r['county'],r['town'])==('mayor','桃园县','杨梅镇')][0]
assert sum(x.get('office')=='mayor' and x.get('county')=='桃园县' and x.get('town')=='杨梅镇' for x in shard['townProfiles'])==1
ks=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [x[k] for k in ks]==raw and 'issued_not_cast' not in x
assert n(11)==profile['issued_not_cast']==6
out=dict(office='mayor',level='town',nature='regular',electionDate='1993-11-27',historicCounty='桃園縣',historicTown='楊梅鎮',taskKey='regular:f01a13d7a761a99a7c2f0119',taskYear=1994,taskScopeNote='统一任务库的1994地方届次内含1993县长选举',evidenceId='yangmei-yearbook-3-5-r8-l8',exactOriginalCell='市長選舉概況!L8，印26–27页，表3-5',tupleControls=dict(zip(ks,raw)),candidate=dict(file='assets/history-local-1993.json',pointer=f'/townProfiles/{idx}/issued_not_cast',operation='add_required_missing_key',value=n(11)),formalCoreFieldsChanged=0)
print(json.dumps(out,ensure_ascii=False,indent=2))
