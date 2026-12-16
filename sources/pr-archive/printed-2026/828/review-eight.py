"""Compare old partial station sums to current printed groups; never change legal scope."""
import collections,gzip,hashlib,json,sys,zipfile
from pathlib import Path
import xlrd

root=Path(sys.argv[1]); result=Path(sys.argv[2])
def read(p):
 p=root/p;b=p.read_bytes()
 return json.loads(gzip.decompress(b) if p.suffix=='.gz' else b)
def sha(p):return hashlib.sha256((root/p).read_bytes()).hexdigest()
def one(rows,key):
 rr={key(x):x for x in rows}; assert len(rr)==len(rows);return rr
def k(r):return r['contestId'],r['station']
def id_(r):return (r['contestId'],r['town'],tuple(sorted(r['memberVillages'])))
def total(rr,fields):
 return {f:sum(x['statistics'][f] for x in rr) for f in fields}
def integer(s):
 v=str(s).replace(',','');assert v.isdecimal(),v
 return int(v)
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
counties={'68000':('828-68000-candidate-original-reporting-units-v2.json.gz','790',2),
          '10007':('832-candidate-changhua-reporting-units.json.gz','783',6)}
pref='assets/village-precincts/2026-council-'
approved=read(pref+'intake.json')
formal={}
for b in ('plains','mountain'):
 p=pref+b+'.json'
 assert sha(p)==next(r['sha256'] for r in approved['files'] if r['ballot']==b)
 for r in read(p)['stations']:
  if r['countyCode'] in counties:
   assert k(r) not in formal and r['unitId'] is None
   formal[k(r)]=r
out=[]
with zipfile.ZipFile(root/'all.zip') as zz:
 assert sha('all.zip')==approved['sourceArchive']['sha256']
 for co,(file,legacy,count) in counties.items():
  cc,=[r for r in approved['counties'] if r['code']==co]
  workbook=zz.read(cc['member'])
  assert hashlib.sha256(workbook).hexdigest()==cc['workbookSha256']
  xl=xlrd.open_workbook(file_contents=workbook)
  oldV=one(read(legacy+'-original-village-units.json.gz'),id_)
  oldS=one(read(legacy+'-station-ballot-statistics.json.gz'),k)
  n=0
  for r in read(file):
   previous=r['priorPartialStatistics']; current=r['statisticsAfter']
   if previous is None or previous==current:continue
   n+=1; c,t,m=r['contestId'],r['townOfficial'],tuple(r['originalMembers'])
   v=oldV[c,t,m]; assert v['fullyMappedStatistics'] is None
   older=set(v['mappedStationNumbers']); newer={s['station'] for s in r['stationEvidence']}
   assert total([oldS[c,s] for s in older],fields)==previous==v['mappedPrecinctStatistics']
   assert total([formal[c,s] for s in newer],fields)==current
   vv=collections.Counter()
   sources=[]
   for s in sorted(older|newer):
    f=formal[c,s]; z=oldS[c,s]
    sh=xl.sheet_by_name(f['sourceSheet']); index=f['sourceRow']-1
    header=sh.row_values(1); row=sh.row_values(index)
    assert row[2].zfill(4)==s
    cols={fld:next(i for i,h in enumerate(header) if str(h).startswith(letter+'\n'))
          for fld,letter in zip(fields,('G','C','A','B'))}
    assert {fld:integer(row[i]) for fld,i in cols.items()}==f['statistics']==z['statistics']
    label=''.join(sh.cell_value(i-1,1) for i in [f['sourceRow'],*f['continuationRows']])
    assert label==f['originalVillageLabel']
    rawvotes={cid:integer(row[ord(col)-65]) for cid,no,number,col in f['votes']}
    assert rawvotes=={q[0]:q[2] for q in f['votes']}
    if s in newer:vv.update(rawvotes)
    sources.append(dict(station=s,inOldPartial=s in older,inPrinted=s in newer,ballotLabel=label,
        sheet=f['sourceSheet'],excelRows=[f['sourceRow'],*f['continuationRows']],statistics=f['statistics'],
        priorScopeStatus=z.get('scopeStatus'),oldEvidenceLabel=z.get('originalUnitLabel')))
   assert dict(vv)==r['candidateVotesControlOnly']==v['candidateVotes']
   delta={f:current[f]-previous[f] for f in fields}
   expected={f:sum(x['statistics'][f]*(int(x['inPrinted'])-int(x['inOldPartial'])) for x in sources) for f in fields}
   assert delta==expected and older!=newer
   out.append(dict(countyCode=co,contestId=c,town=t,originalMembers=m,oldPartial=previous,
       newReporting=current,delta=delta,addedStations=sorted(newer-older),omittedStations=sorted(older-newer),
       stationEvidence=sources,workbookMember=cc['member'],workbookSha256=cc['workbookSha256'],
       existingCandidateVotesUnchanged=dict(vv),status='scope_difference_preserve_both_no_legal_mapping'))
  assert n==count and len(out) in (2,8)
result.write_text(json.dumps(dict(status='evidence_only',baseline='43d2de0f4c3e6714f76fb08f20e9268967f8c26d',
 websitePublicationNotRequiredForScopeAdjudication=True,electionDate='2026-11-28',cecZipSha256=sha('all.zip'),
 changedOfficialVotes=0,rows=out),ensure_ascii=False,sort_keys=True,indent=2)+'\n')
for r in out:
 print(r['town'],r['originalMembers'],r['addedStations'],r['omittedStations'],r['delta'])
 for s in r['stationEvidence']:
  if s['inOldPartial']!=s['inPrinted']: print('  ',s['station'],s['ballotLabel'],s['statistics'])
