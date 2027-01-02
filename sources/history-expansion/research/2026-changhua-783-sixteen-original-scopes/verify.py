"""Replay 16 exact original reporting units against the unchanged archived official XLS and ODS."""
import collections,gzip,hashlib,json,pathlib,re,zipfile,xml.etree.ElementTree as ET
import xlrd
root=pathlib.Path(__file__).resolve().parents[4]
read=lambda p:json.loads((root/p).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
oldroot='reports/research-handoffs/'
proof=[read(oldroot+p+'/proof.json') for p in ['20270102-changhua-xiabu-two-ballots','20270102-changhua-871-eight-original-scopes','20270102-changhua-783-six-whole-original-scopes']]
orig=proof[0]['originalRecords']
xls=gzip.decompress((root/'sources/history-expansion/research/2026-changhua-council-original/official-precinct-workbook-10007.xls.gz').read_bytes())
assert sha(xls)==orig['memberSha256'];book=xlrd.open_workbook(file_contents=xls)
ods=(root/orig['signedODS']['path']);assert sha(ods.read_bytes())==orig['signedODS']['sha256']
xml=ET.fromstring(zipfile.ZipFile(ods).read('content.xml'));ns={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0'}
sheets={};scope={}
for t in xml.findall('.//t:table',ns):
 name=t.get('{'+ns['t']+'}name');st=None
 for i,row in enumerate(t.findall('t:table-row',ns),1):
  a=[]
  for c in row.findall('t:table-cell',ns):a+=[''.join(c.itertext())]*min(20,int(c.get('{'+ns['t']+'}number-columns-repeated','1')))
  m=re.fullmatch(r'彰化縣(.+?)第(\d{4})投開票所',a[0] if a else '')
  if m:st=m.group(2);scope.setdefault(st,{'town':m.group(1),'plains':[], 'mountain':[],'none':[]})
  if st:
   for b,tag in [('plains','平地原住民'),('mountain','山地原住民'),('none','無')]:
    if tag in a:
     j=a.index(tag);v=a[j-1] if j else ''
     sheets[(name,i)]={'station':st,'town':scope[st]['town'],'ballot':b,'village':v};scope[st][b].append(v)
def check_row(z):
 sh=book.sheet_by_name(z['sourceSheet']);r=sh.row_values(z['sourceRow']-1);n=int(r[2]);assert f'{n:04}'==z['station']
 j=3+len(z['votes']);stats={'registered_voters':int(r[j+6]),'ballots_cast':int(r[j+2]),'valid_votes':int(r[j]),'invalid_votes':int(r[j+1])};assert stats==z['statistics']
 for id,n,v,col in z['votes']:assert int(r[ord(col)-ord('A')])==v and int(sh.cell_value(2,ord(col)-ord('A')).split('\n')[0])==n
 raw=''.join(sh.cell_value(i-1,1) for i in [z['sourceRow'],*z['continuationRows']]);assert raw==z['originalVillageLabel']
 for i in z['continuationRows']:assert not sh.cell_value(i-1,2)
 return sh
nt=0;nzero=0;cells=0;printed=0
for b in ['plains','mountain']:
 first=proof[0]['shards'][b]
 rows=[dict(unit=first['unit'],originalRows=first['parentControlRows'],nonApplicableZeroRows=first['nonApplicableOriginalZeroStations'])]+proof[1]['scope'][b]['rows']+proof[2]['scope'][b]['rows']
 current=read(f'assets/village-elections/2026-council-{b}/10007.json');assert current['units'][-len(rows):]==[r['unit'] for r in rows]
 seen=set()
 for q in rows:
  u=q['unit'];members=set(u['nameOfficial'].split('、')); stations={st for st,r in scope.items() if r['town']==u['townOfficial'] and members&set(r[b])}
  assert stations==set(u['stationIds']) and all(set(scope[st][b])<=members for st in stations) and set(x for st in stations for x in scope[st][b])==members
  for z,ev in zip(q['originalRows'],u['stationEvidence']):
   assert z['station']==ev['id'] and z['station'] not in seen;seen.add(z['station']);check_row(z);nt+=1;cells+=len(z['votes']);printed+=4
   for t in ev['signedScopeRows']:
    s=sheets[(t.get('sheet',t.get('worksheet')),t['row'])];assert s=={'station':z['station'],'town':u['townOfficial'],'ballot':b,'village':t['village']}
  for z in q['nonApplicableZeroRows']:
   check_row(z);assert not scope[z['station']][b] and all(v==0 for v in z['statistics'].values()) and all(v[2]==0 for v in z['votes']);nzero+=1
 # Independent worksheet printed town total equals all original stations and the proof parent totals.
 sh=book.sheet_by_name('第9選舉區' if b=='plains' else '第10選舉區');j=5 if b=='plains' else 11
 towns={u['townOfficial'] for u in current['units'][-len(rows):]}
 for town in towns:
  found=[sh.row_values(i) for i in range(sh.nrows) if sh.cell_value(i,0)==town and not sh.cell_value(i,2) and not sh.cell_value(i,1)];assert len(found)==1
  row=found[0];actual={'registered_voters':int(row[j+6]),'ballots_cast':int(row[j+2]),'valid_votes':int(row[j]),'invalid_votes':int(row[j+1])}
  for p in proof[1:]:
   if town not in p['scope'][b]['parents']:continue
   assert actual==p['scope'][b]['parents'][town]['originalStatistics']
print(json.dumps({'units':16,'officialStationRows':nt,'nonApplicableZeroRows':nzero,'exactOriginalCandidateCells':cells,'exactOriginalStatisticsFields':printed,'sameBallotSignedRows':True,'wholeGroupsUnsplit':True},ensure_ascii=False))
