import hashlib, json, pathlib, re, sys, subprocess
from collections import defaultdict
spec={'tc':('台中市',6,183,'taichung','7002c994-c9d7-439c-b9bd-d62577510d5e'),'ch':('彰化县',4,275,'changhua','0f640e7c-8668-4ab0-b43a-dd78d460bf93'),'mi':('苗栗县',2,244,'miaoli','cd85decd-4598-42de-ac2c-9807501aee27'),'pt':('屏东县',3,217,'pingtung','3d94dbea-2f42-42f6-8b7b-2692c07d3d55')}
formal=json.loads(pathlib.Path('formal.json').read_text())
for code in sys.argv[1:] or spec:
 county,d,n,slug,file=spec[code]; key=f'by:legislative:2015-02-07:{county}:{d}'
 c=next(x for x in formal['contests'] if x['id']==key); names=sorted(c['candidates'],key=lambda x:x['number']); k=len(names)
 towns={t['name']:t for t in c['town_results']}
 rows=[]; town=None; pages=[]; vote_groups=defaultdict(lambda:[0]*(k+4)); seen=[]
 for p,page in enumerate(subprocess.check_output(['pdftotext','-layout',code+'.pdf','-'],text=True).split('\f'),1):
  if not re.search(r'表\s*8\b',page): continue
  pages.append(p)
  assert all(f"({x['number']}){x['name']}" in page for x in names),(code,p,'ballot names')
  for line in page.splitlines():
   first=line.split()[0] if line.split() else ""
   if first in towns and re.match(r"^\s*\S+\s+[\d,]+\s+[\d,]+",line) and not re.match(r"^\s*\S+\s+\d{3}\s+(?:[\d,]+\s+){"+str(k+7)+r"}",line): town=first; continue
   m=re.fullmatch(r'(.*?)\s+(\d{3})\s+((?:[\d,]+\s+){'+str(k+7)+r'})\d+(?:\.\d+)?\s*%\s*',line)
   if not m: continue
   before,station,rest=m.groups(); loc=before.split()
   if loc and loc[0] in towns: town=loc.pop(0)
   assert town,(p,line)
   vals=[int(a.replace(',','')) for a in rest.split()]; v=vals[:k]; valid,invalid,ballots,uncast,issued,unused,electorate=vals[k:]
   assert len(vals)==k+7 or False
   assert sum(v)==valid and valid+invalid==ballots<=electorate and ballots+uncast==issued and issued+unused==electorate,(code,station,vals)
   row=dict(station=station,townAsPrinted=town,villageLabelAsPrinted=' '.join(loc) if loc else None,ballotVotes=v,electorate=electorate,ballots=ballots,valid=valid,invalid=invalid,pdfPage=p)
   rows.append(row); seen.append(int(station))
   for group in [town,None]:
    for i,x in enumerate(v+[electorate,ballots,valid,invalid]): vote_groups[group][i]+=x
 assert seen==list(range(1,n+1)),(code,len(seen),sorted(set(range(1,n+1))-set(seen)),set(seen)-set(range(1,n+1)))
 assert set(vote_groups)==set(towns)|{None},(code,set(vote_groups),set(towns))
 for label,ref in [(None,c),*towns.items()]:
  expected=[x['votes'] for x in sorted(ref['candidates'],key=lambda x:x['number'])]+[ref['turnout'][x] for x in ['electorate','ballots','valid','invalid']]
  assert vote_groups[label]==expected,(code,label,vote_groups[label],expected)
 s=hashlib.sha256(pathlib.Path(code+'.pdf').read_bytes()).hexdigest()
 data=dict(schemaVersion=1,publicationStatus='official-precinct-download-only',contestId=key,date='2015-02-07',nature='by-election',office='legislative',ballot='regional',scope='polling-station-not-legal-village-mapping',mapRenderable=False,source=dict(url=f'https://web.cec.gov.tw/api/file/{file}.pdf',sha256=s,document='表8',physicalPages=[min(pages),max(pages)]),ballotOrder=[{q:x[q] for q in ['number','name']} for x in names],rows=rows,limits=['只提供原表逐所數值，村里名是原印标签，不认定法定辖界或分票。','不改变候选人名次、正式乡镇/选区汇总、运行时村里图层。'])
 pathlib.Path(f'2015-{slug}-d{d}-legislative.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
 print(code,len(rows),k,len(towns),pages,s,vote_groups[None],sum(r['villageLabelAsPrinted'] is None for r in rows))
# Independent replay compared with archived evidence; combined group stays unsplit.
for slug,arch in [('taichung','tm'),('changhua','m3'),('miaoli','tc2'),('pingtung','p3')]:
 files=list(pathlib.Path('.').glob('2015-'+slug+'-*.json'))
 if not files: continue
 dest=files[0]; x=json.loads(dest.read_text()); a=json.loads(pathlib.Path(arch+'-archive.json').read_text()); k=len(x['ballotOrder'])
 by={r[0]:r for r in a}; assert len(by)==len(a)==len(x['rows'])
 groups=[]
 for r in x['rows']:
  s=by[r['station']]
  assert [r['townAsPrinted'],r['pdfPage']]==[s[1],s[-1]] and r['ballotVotes']==s[3:k+3] and [r['valid'],r['invalid'],r['ballots'],r['electorate']]==s[k+3:k+6]+[s[k+9]], (r,s)
  if r['villageLabelAsPrinted']!=s[2]:
   members=s[2].split('／')
   assert len(members)>1 and members[0]==r['villageLabelAsPrinted']
   r['reportedGroupLabels']=members
   groups.append(r['station'])
 if groups:
  x['groupEvidence']={'url': 'https://web.cec.gov.tw/api/file/'+('d9414eb6-ecea-4ff9-b618-8f0ddf8f8b9f.pdf#page=2' if slug=='miaoli' else '6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=23'),'stationIds':groups}
  x['limits'].append('另有共同投票所，票数只属于整所，不归入任一村里。')
 dest.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
