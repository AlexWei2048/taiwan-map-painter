import collections as C, json, pathlib, re, zipfile, hashlib, xlrd
P=pathlib.Path('.')
archive=P/'all.zip'
expect='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert hashlib.sha256(archive.read_bytes()).hexdigest()==expect
j=lambda p:json.loads(P.joinpath(p).read_bytes())
intv=lambda k:int(str(k).replace(',','')) if str(k).replace(',','').strip() else 0
x=j('candidates.json')
assert len(x['records'])==316
by=C.defaultdict(list)
with zipfile.ZipFile(archive) as z:
 for county,ballot in [('10017','plains'),('10017','mountain'),('10010','mountain')]:
  fp=f'2026-council-{ballot}-{county}.json'
  d=j(fp); source=d['source']; rows={(r['contestId'],r['station']):r for r in d['stations']}
  fields=d['statisticsFields']
  member,=[s for s in z.namelist() if f'縣表3-2-{county}' in s and s.endswith('.xls')]
  raw=z.read(member); book=xlrd.open_workbook(file_contents=raw)
  for c in x['records']:
   if (c['countyCode'],c['ballot'])!=(county,ballot) or len(c['printedRows'])!=1:continue
   e,=c['printedRows']
   co,sid=c['contest'],e['station']; y=rows[co,sid]; loc=y['sourceLocator']
   assert e['sourceLocator']==loc and y['unitId'] is None
   sh=book.sheet_by_name(loc['sheet'])
   i=loc['row']-1
   assert str(sh.cell_value(i,2)).zfill(4)==sid
   labels=[sh.cell_value(t-1,1) for t in [loc['row']]+loc['continuationRows']]
   assert labels==y['originalLabels']
   vals=y['votes']; n=len(vals)
   assert y['statistics']==c['statistics']==dict((k,intv(sh.cell_value(i,n+j))) for k,j in [('registered_voters',9),('ballots_cast',5),('valid_votes',3),('invalid_votes',4)])
   assert len(vals)>0 and {v[0]:intv(sh.cell_value(i,2+v[1])) for v in vals}==c['candidateControlOnly']
   key=[c['contest'],c['town'],c['members']]
   digest=hashlib.sha256(json.dumps(key,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()[:24]
   by[county,ballot].append(dict(reportingKey=digest,electionDate='2026-11-28',countyCode=county,ballot=ballot,office='council',nature='regular',contestId=co,townOfficial=c['town'],scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',scopeType='original_combined_village_reporting_unit' if len(c['members'])>1 else 'original_single_village_reporting_unit',originalMembers=c['members'],unitId=None,mappingNotProposed=True,boundaryNotProposed=True,mayUseAsWholeVillage=False,allocateToMemberVillage=False,statisticsAfter=c['statistics'],candidateVotesControlOnly=c['candidateControlOnly'],stationEvidence=[dict(station=sid,sheet=loc['sheet'],rows=[loc['row']]+loc['continuationRows'],originalLabelLines=labels,scopeEvidenceStatus=e['sourceStatus'])],researchPR=762 if county=='10017' else 772,originalWorkbook=member,workbookSha256=hashlib.sha256(raw).hexdigest(),sourceArchiveSha256=expect))
  assert len({r['reportingKey'] for r in by[county,ballot]})==len(by[county,ballot])
assert tuple(map(len,by.values()))==(47,37,92)
for (county,b),rows in by.items():
 n=f'2026-council-reporting-{county}-{b}-762-772-original.json'
 P.joinpath(n).write_text(json.dumps(dict(schemaVersion=1,date='2026-11-28',office='council',countyCode=county,ballot=b,grain='original_printed_reporting_unit_not_legal_village_mapping',scopeStatus='single_printed_station_reporting_scope_only',sourceArchive=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',sha256=expect),statisticsFields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],units=sorted(rows,key=lambda r:(r['contestId'],r['stationEvidence'][0]['station']))),ensure_ascii=False,separators=(',',':'))+'\n')
 print(n,len(rows),sum(len(u['originalMembers'])>1 for u in rows),sum(u['statisticsAfter']['valid_votes'] for u in rows))
