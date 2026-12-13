"""Verify source fingerprints, reproduce before/after routing evidence and compare with official workbook labels through pinned PR #819."""
import csv,gzip,json,re,sys,subprocess
import xml.etree.ElementTree as E
from collections import Counter
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
folder=Path(sys.argv[1] if len(sys.argv)>1 else 'ref')
folder.mkdir(exist_ok=True)
sources=json.loads(Path('sources.json').read_text())
for name,src in sources.items():
 f=folder/name
 if not f.exists():
  with urlopen(src['url'],timeout=60) as response:f.write_bytes(response.read())
 assert sha256(f.read_bytes()).hexdigest()==src['sha256'],name
pages=subprocess.check_output(['pdftotext','-layout',str(folder/'nov.pdf'),'-'],text=True).split('\f')
assert len(pages)==21 and not pages[-1].strip()
october={}
tag='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
a=E.fromstring(ZipFile(folder/'oct.ods').read('content.xml'))
st=None
for i,row in enumerate(a.iter(tag+'table-row'),1):
 cells=[]
 for c in row:
  val=' '.join(''.join(p.itertext()) for p in c if p.tag.endswith('}p'))
  cells.extend([val]*min(12,int(c.get(tag+'number-columns-repeated',1))))
 if len(cells)<9:continue
 if cells[0]:
  m=re.fullmatch(r'高雄市(.+?)第(\d{4})投開票所',cells[0])
  st=(m[1],m[2]) if m else None
 if st and cells[6] and cells[5]:
  for ballot,label in [('plains','平地'),('mountain','山地')]:
   if label not in cells[5]:continue
   key=(ballot,st[1],cells[6])
   october.setdefault(key,[]).append(dict(xmlRow=i,town=st[0],printedVillage=cells[6],printedScope=cells[7],printedNote=cells[8]))
official={}
for i in range(12,16):
 for r in json.load(gzip.open(folder/f'council{i}.json.gz')):
  k=r['electorate'],r['station']
  assert k not in official
  stats=r['statistics']
  assert sum(r['candidateVotes'].values())==stats['valid_votes']
  assert stats['registered_voters']>=stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
  official[k]=dict(town=r['townOriginal'],villageLabels=[v.strip('、 ，') for v in r['villageOriginalLines']],registeredVoters=stats['registered_voters'],validVotes=stats['valid_votes'],excelRows=r['originalExcelRows'],sheet=r['originalSheet'])
moves=[]
for row in csv.DictReader(Path('notice-moves.tsv').open(),delimiter='\t'):
 b,v=row['ballot'],row['village']
 old,new=row.pop('from'),row.pop('to')
 a,c=[[int(x) for x in row.pop(f).split(',')] for f in ['beforePages','afterPages']]
 btxt=''.join(pages[i-1] for i in a)
 atxt=''.join(pages[i-1] for i in c)
 assert all(k in btxt for k in (old,v,'變更前')),row
 assert all(k in atxt for k in (new,v,'變更後')),row
 if row['changeGroup']=='explicit_november_annotation':
  assert any(v in l and '115年11月異動' in l for l in atxt.splitlines()),row
  assert atxt.count('115年11月異動')
 original=october.get((b,old,v),[])
 if not original:
  assert (b,old,v)==('plains','0986','北端里'),row
  original=october[(b,old,'壽星里')]
 left,right=[official[(b,s)] for s in (old,new)]
 status='present_in_target_label' if v in right['villageLabels'] else 'unresolved_target_village_label_not_listed'
 findings=[]
 if v in left['villageLabels'] and left['registeredVoters']>0:findings.append('active_old_station_still_labels_village')
 if v not in right['villageLabels']:findings.append('new_station_label_does_not_list_village')
 if not right['registeredVoters']:findings.append('target_selected_ballot_zero_registered')
 if v=='鹿埔里' and b=='mountain':
  assert october.get((b,'0263',v))
  findings.append('october_ods_lists_extra_0263_mountain_row')
 if v=='北端里':findings.append('0986_october_ods_and_workbook_label_shouxing_not_beiduan')
 moves.append(dict(**row,fromStation=old,toStation=new,physicalPagesBefore=a,physicalPagesAfter=c,noticeScope='全里',octoberODSBefore=original,officialReturnsFrom=left,officialReturnsTo=right,comparison=status,findings=findings,mayAllocateVotes=False))
assert len(moves)==20 and len({(r['ballot'],r['town'],r['village']) for r in moves})==20
assert sum(r['changeGroup']=='explicit_november_annotation' for r in moves)==10
assert pages[2].count('內興里')>=2 and all(i in pages[2] for i in ('0053','0060','0061'))
out=dict(pollDate='2026-11-28',noticeDate='2026-11-13',documentId='高市選一字第11531503092號',noticePhysicalPages=20,records=moves,summary=dict(moves=20,byBallot=dict(Counter(r['ballot'] for r in moves)),comparison=dict(Counter(r['comparison'] for r in moves))),separateIssues=[dict(town='內門區',station='0053/0060/0061',village='內興里',ballot='plains',physicalPages=[3],status='unresolved_multiple_scope_signals_no_route_exported',reason='Nov 13 comparison shows 內興 in 0053 and in 0061 after rows; October ODS 0061 note sends plains to 0060. Workbooks do not resolve this village-specific discrepancy.'),dict(town='六龜區',station='0030',village='寶來里',physicalPages=[2],status='raw_typo_retained',reason='Nov before row prints 山地/山地; October ODS says 平地/山地 and both explicit Nov transfer indications refer to plains. No claim that the printed typo modifies the ballot.')])
Path('routing.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(out['summary'])
