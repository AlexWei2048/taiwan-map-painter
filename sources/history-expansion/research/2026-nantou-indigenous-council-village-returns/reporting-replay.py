"""Compare previously unresolved station geography with documented returns labels, not legal scope."""
import csv,gzip,hashlib,io,json,re,subprocess,sys,zipfile
from collections import defaultdict
from pathlib import Path
import xlrd
here=Path(__file__).resolve().parent
p=Path(sys.argv[1]) if len(sys.argv)>1 else here
s=json.loads((here/'reporting-sources.json').read_text())
def b(f):
 x=p/f
 d=x.read_bytes() if x.exists() else subprocess.check_output(['curl','-fsSL','--max-time','80',s[f]['url']])
 assert hashlib.sha256(d).hexdigest()==s[f]['sha256'],f
 return d
z=zipfile.ZipFile(io.BytesIO(b('returns.zip')))
member=next(f for f in z.namelist() if '縣表3-2-10008' in f)
raw=z.read(member)
w=xlrd.open_workbook(file_contents=raw)
prev=json.loads(gzip.decompress(b('unresolved-scope.json.gz')))
hist=json.loads(b('history.json'))
numbers={r['candidacy_id']:str(r['ballot_number']) for r in hist['candidacies'] if r['contest_id'] in {x['contestId'] for x in prev}}
online={i:{v['tboxNo'] for d in json.loads(b(i+'.json'))['depts'] for l in d['lis'] for v in l['tboxs']} for i in ['02','03']}
doc=subprocess.check_output(['pdftotext','-layout','-f','18','-l','18','-','-'],input=b('notice.pdf')).decode()
if '0486' not in doc:doc=subprocess.check_output(['pdftotext','-layout','-f','17','-l','17','-','-'],input=b('notice.pdf')).decode()
assert re.search(r'0486[^\n]*卡里布安村[^\n]*\n\s*平地原住民\s+同富村',doc)
tv=defaultdict(list)
for f in ['plain.csv','mountain.csv']:
 for i,x in enumerate(csv.DictReader(io.StringIO(b(f).decode('utf-8-sig'))),2):
  d=int(re.search(r'第(\d+)選舉區',x['選區'])[1])
  tv[d,x['鄉鎮市區'],x['村里']].append((f,i,x['號次'],int(x['得票數'])))
outputs=[]
for d in range(6,9):
 sh=w.sheet_by_name(f'第{d}選舉區')
 cols=[(re.match(r'^(\d+)\n',v)[1],j) for j,v in enumerate(sh.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
 N=len(cols)
 t='';current=None;stations=[]
 num=lambda x:int(str(x).replace(',',''))
 for i in range(4,sh.nrows):
  a=sh.row_values(i)
  if a[0]:t=a[0]
  if re.fullmatch('[0-9]+',str(a[2])):
   current=dict(station=str(a[2]).zfill(4),town=t,labels=[a[1]],rows=[i+1],votes={k:num(a[j]) for k,j in cols},
        statistics={k:num(a[N+j]) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]})
   st=current['statistics']
   assert sum(current['votes'].values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   stations.append(current)
  elif a[2]:current=None
  elif a[1] and current:
   current['labels'].append(a[1]);current['rows'].append(i+1)
 for r in prev:
  if int(r['contestId'][-2:])!=d:continue
  old=next(x for x in stations if x['station']==r['station']); assert not r['villageMembers']
  assert old['town']==r['town'] and old['statistics']==r['statistics']
  assert old['votes']=={numbers[k]:v for k,v in r['candidateVotes'].items()}
  assert r['station'] not in online['03' if d==6 else '02']
  l=''.join(old['labels'])
  assert not re.search('[、,，]',l)
  g=[x for x in stations if x['town']==r['town'] and ''.join(x['labels'])==l]
  other=tv[d,r['town'],l]
  assert len(other)==N
  target={x[2]:x[3] for x in other}
  assert target=={k:sum(v['votes'][k] for v in g) for k,_ in cols}
  outputs.append(dict(district=d,town=r['town'],reportLabel=l,stationEvidence=old,originalFinalReportGroupStations=[dict(station=z['station'],rows=z['rows']) for z in g],
     taiwanVotesSource=other[0][0],taiwanVotesRows=[x[1] for x in other],finalReportGroupVotes=target,scopeStatus='final_count_reporting_label_confirmed_legal_precinct_scope_unresolved',
     mapEligibleFromThisEvidence=False,votesAdded=0))
assert len(outputs)==16
assert sum(x['stationEvidence']['statistics']['valid_votes'] for x in outputs)==613
assert len({(x['district'],x['town'],x['reportLabel']) for x in outputs})==16
assert sum(sum(x['finalReportGroupVotes'].values()) for x in outputs)==923
out=dict(workbookMember=member,workbookSha256=hashlib.sha256(raw).hexdigest(),electionDate='2026-11-28',countyCode='10008',records=outputs)
f=here/'reporting-labels.json'
txt=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
if '--generate' in sys.argv:f.write_text(txt)
else:assert f.read_text()==txt
print('16 final reporting labels, 613 existing valid votes, 16 candidate-by-candidate group results agree (923 group votes); 16 legal station scopes remain unresolved.')
