import collections as C,hashlib,json,pathlib,re,zipfile
import xlrd
p=pathlib.Path('.')
def read(n):return json.loads((p/n).read_bytes())
zfile=p/'all.zip'
digest='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert hashlib.sha256(zfile.read_bytes()).hexdigest()==digest
x=read('candidates.json'); assert len(x['records'])==140
by=C.defaultdict(list); cnt=C.Counter(); locs={}
def number(s):
 if isinstance(s,(int,float)) and s==int(s):return int(s)
 q=str(s).strip().replace(',','')
 if re.fullmatch(r'\d+',q):return int(q)
 return None
with zipfile.ZipFile(zfile) as z:
 for county,ballot in [('10017','plains'),('10017','mountain'),('10010','mountain')]:
  base=read(f'2026-council-{ballot}-{county}.json')
  records={(v['contestId'],v['station']):v for v in base['stations']}
  file,=[s for s in z.namelist() if f'縣表3-2-{county}' in s and s.endswith('.xls')]
  raw=z.read(file); sha=hashlib.sha256(raw).hexdigest()
  locs[county+':'+ballot]={'member':file,'sha256':sha}
  book=xlrd.open_workbook(file_contents=raw)
  for group in x['records']:
   if (group['countyCode'],group['ballot'])!=(county,ballot):continue
   out=[]; sumExisting=C.Counter(); sumVotes=C.Counter()
   for rr in group['printedRows']:
    sid=rr['station']; r=records[group['contest'],sid]; pos=r['sourceLocator'];i=pos['row']-1
    sheet=book.sheet_by_name(pos['sheet']); assert str(sheet.cell_value(i,2)).zfill(4)==sid
    labels=[sheet.cell_value(j-1,1) for j in [pos['row']]+pos['continuationRows']]
    assert labels==r['originalLabels'] and rr['sourceLocator']==pos
    votes=r['votes'];n=len(votes)
    orig={k:number(sheet.cell_value(i,n+j)) for k,j in [('registered_voters',9),('ballots_cast',5),('valid_votes',3),('invalid_votes',4)]}
    for k,v in orig.items():
     if v is not None:assert r['statistics'][k]==v;cnt['direct_stat_cells']+=1
     else:cnt['blank_stat_cells']+=1
    for cell in votes:
     key,num,vote=cell[:3]
     u=number(sheet.cell_value(i,num+2))
     if u is not None: assert vote==u;cnt['direct_candidate_cells']+=1
     else:cnt['blank_candidate_cells']+=1
     sumVotes[key]+=vote
    sumExisting.update(r['statistics'])
    out.append({'station':sid,'sheet':pos['sheet'],'rows':[pos['row']]+pos['continuationRows'],'labels':labels,'rawPrintedStatistics':orig})
   assert dict(sumExisting)==group['statistics'] and dict(sumVotes)==group['candidateControlOnly']
   assert len(out)>1
   by[county+':'+ballot].append({'contest':group['contest'],'town':group['town'],'originalMembers':group['members'],'stationRecords':out,'existingValidVotesAsControl':group['statistics']['valid_votes'],'noWholeVillage':True})
tot={k:{'groups':len(v),'stations':sum(len(g['stationRecords']) for g in v),'existingValidVotesControl':sum(g['existingValidVotesAsControl'] for g in v)} for k,v in by.items()}
result={'schemaVersion':1,'baseline':x['base'],'status':'research_replay_only','sourceZip':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':digest},'workbooks':locs,'checks':dict(cnt),'counts':tot,'groups':by,'limitations':['No printed multi-station subtotal was found or inferred from its component rows.','Candidate votes and precinct stats already published; no duplicate import.','Shared labels do not establish a new village mapping or an exact boundary.'],'closureApproved':False}
(p/'multistation.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps({'totals':tot,'checks':dict(cnt)},ensure_ascii=False))
