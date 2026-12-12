"""python verify.py amended.docx voting-statistics.csv.gz [--write]"""
import collections as C,csv,gzip,hashlib,io,json,pathlib,re,sys,xml.etree.ElementTree as E
from zipfile import ZipFile
p=pathlib.Path(__file__).resolve().parent
doc,stats=map(pathlib.Path,sys.argv[1:3])
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
root=E.fromstring(ZipFile(doc).read('word/document.xml'))
stations={}
def cell(c):
 v=c.find(f'{W}tcPr/{W}vMerge')
 return ''.join(u.text or '' for u in c.iter(W+'t')).strip(),v.get(W+'val','continue') if v is not None else None
for ti,t in enumerate(root.iter(W+'tbl'),1):
 town=None; station=None; carry={}
 for ri,r in enumerate(t.findall(W+'tr'),1):
  cs=r.findall(W+'tc')
  if len(cs)==1:
   v=cell(cs[0])[0]
   if re.fullmatch(r'[\u3400-\u9fff]{2,4}[市鎮鄉]',v): town=v; station=None; carry={}
   continue
  assert len(cs)==9
  cells=list(map(cell,cs))
  if cells[0][0].isdigit():
   sid=f'{int(cells[0][0]):04}'
   assert town and sid not in stations
   station=stations[sid]=dict(station=sid,town=town,table=ti,rows=[])
  if station is None:
   continue
  assert not cells[0][0] or cells[0][0].isdigit(),(ti,ri,cells[0])
  vals=[]
  for j in (5,6,7):
   raw,merge=cells[j]
   if merge=='continue':
    assert not raw and j in carry,(ti,ri,j)
    v,ref=carry[j]
   else:
    v,ref=raw,ri
    if merge=='restart':carry[j]=(v,ref)
    else:carry.pop(j,None)
   vals.append((v,ref))
  (v,vrow),(nei,nrow),(tag,trow)=vals
  ballots=(['plains'] if '平地' in tag else [])+(['mountain'] if '山地' in tag else [])
  station['rows'].append(dict(row=ri,village_raw=v,neighbors_raw=nei,status_raw=tag,village_source_row=vrow,neighbors_source_row=nrow,status_source_row=trow,ballots=ballots))
assert set(stations)=={f'{n:04}' for n in range(1,509)}
archive=[]
for s in sorted(stations):
 r=stations[s]; archive.append(r)
by={}; report={b:C.Counter() for b in ('plains','mountain')}; issues=[]
for x in csv.DictReader(io.StringIO(gzip.decompress(stats.read_bytes()).decode())):
 b=x['ballot']
 if x['office']!='council' or b not in report or x['county_code']!='10005': continue
 s=x['station']; assert (s,b) not in by and x['town_name']==stations[s]['town']; by[s,b]=True
 rows=[r for r in stations[s]['rows'] if b in r['ballots']]
 unknown=any(not r['status_raw'] or (b in r['ballots'] and (not r['village_raw'] or not r['neighbors_raw'])) for r in stations[s]['rows'])
 named=sorted({r['village_raw'] for r in rows if r['village_raw']})
 el=int(x['registered_voters']); assert el>=int(x['ballots_cast'])==int(x['valid_votes'])+int(x['invalid_votes'])
 if el==0: state='zero_electorate_with_listed_scope' if named else 'zero_electorate_no_listed_scope'
 elif not named or unknown:
  state='review_required'
  issues.append(dict(station=s,town=x['town_name'],ballot=b,scope_present=bool(named),unresolved_cells=unknown))
 else:
  state='multiple_printed_village_labels' if len(named)>1 else 'one_printed_village_label'
 report[b][state]+=1
 r=stations[s]
 r.setdefault('ballot_crosscheck',{})[b]={'printed_labels':named,'state':state}
assert set(by)=={(s,b) for s in stations for b in report}
checks=dict(stations=len(stations),ballot_station_rows=len(by),towns=len({s['town'] for s in archive}),source_rows=sum(len(s['rows']) for s in archive),classification=report,issues=issues,source_sha256=hashlib.sha256(doc.read_bytes()).hexdigest(),stats_sha256=hashlib.sha256(stats.read_bytes()).hexdigest())
for name,obj in [('scope-observations.json.gz',archive),('crosscheck.json',checks)]:
 data=(json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
 f=p/name
 if '--write' in sys.argv:f.write_bytes(gzip.compress(data,mtime=0) if f.suffix=='.gz' else data)
 else:assert (gzip.decompress(f.read_bytes()) if f.suffix=='.gz' else f.read_bytes())==data
print('PASS', {k:v for k,v in checks.items() if k!='issues'}, 'issues',len(issues))
