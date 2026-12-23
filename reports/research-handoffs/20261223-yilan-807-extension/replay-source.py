import json,gzip,glob,collections as C,xlrd,re,hashlib
from lxml import html
from pathlib import Path
def norm(v):return html.fromstring('<div>'+v+'</div>').text_content() if '<' in v else v
a=json.load(gzip.open('807-village-original-votes-and-evidence.json.gz','rt'));wb=xlrd.open_workbook('yilan-workbook.xls')
out=[];held=[]
for ballot,n,source in [('plains',11,'807-0310002.json'),('mountain',12,'807-0210002.json'),('mountain',13,'807-0210002.json')]:
 d={(u['contestId'],u['townOfficial'],u['nameOfficial']):u for u in json.load(open('10002-'+ballot+'.json'))['units']};r=C.defaultdict(list)
 for f in glob.glob('2026-council-reporting-10002-'+ballot+'*.json'):
  for v in json.load(open(f))['units']:r[(v['contestId'],v['townOfficial'],tuple(sorted(v['originalMembers'])))].append(v)
 scope=C.defaultdict(list)
 for dept in json.load(open(source))['depts']:
  for li in dept['lis']:
   for t in li['tboxs']:scope[t['tboxNo']].append({'dept':dept['deptCode'],'code':li['liCode'],'name':li['liName'],'scope':norm(t['ScopeLiName'])})
 s=wb.sheet_by_name(f'第{n}選舉區');num=1 if n==11 else 2;rows=[];town=None;prev=None
 roster={str(x['number']):x['id'] for x in json.load(open('10002-'+ballot+'.json'))['candidates'] if x['contestId']==f'council:10002:{n}'}
 colids=[roster[s.cell_value(2,3+j).split('\n')[0].strip()]for j in range(num)];assert len(set(colids))==num
 for i in range(5,s.nrows):
  row=s.row_values(i);name,member,station=row[:3]
  if name.strip():town=name.strip()
  if str(station).strip().isdigit():
   station=str(station).zfill(4);vals=list(map(int,row[3:3+num]));st=list(map(int,[row[3+num],row[4+num],row[5+num],row[9+num]]))
   prev={'town':town,'station':station,'members':[member.rstrip('、')],'votes':{colids[j]:v for j,v in enumerate(vals)},'statistics':dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],st)),'rows':[i+1]};rows.append(prev)
  elif not name and member and not any(row[3:]) and prev:
   prev['members'].append(member.rstrip('、'));prev['rows'].append(i+1)
 for u in a:
  if u['electorate']!=ballot or u['contestId']!=f'council:10002:{n}':continue
  main=d.get((u['contestId'],u['town'],u['rawVillageLabel']));mt=r[(u['contestId'],u['town'],tuple(sorted(u['memberVillages'])))]
  if (main and dict(main['votes'])==u['candidateVotes'])or any(v['candidateVotesControlOnly']==u['candidateVotes']for v in mt):continue
  if u['mappingStatus']!='candidate_by_candidate_and_statistics_reconciled':
   held.append([ballot,u['town'],u['rawVillageLabel'],'source_scope_unresolved']);continue
  members=set(u['memberVillages']);hits=[x for x in rows if x['town']==u['town'] and set(x['members'])&members]
  # Require no overlapping larger printed group and no pre-existing different scope w/ positive station.
  if any(not set(x['members'])<=members for x in hits):held.append([ballot,u['town'],u['rawVillageLabel'],'larger_printed_scope',hits]);continue
  vv=C.Counter();ss=C.Counter();problems=[];positive=[]
  for x in hits:
   vv.update(x['votes']);ss.update(x['statistics'])
   if x['statistics']['registered_voters']>0:
    positive.append(x['station'])
    # actual ballot place scope by exact official li codes/names; not physical address
    sc=scope[x['station']]
    if set(t['name']for t in sc)!=set(x['members']):problems.append((x['station'],x['members'],sc))
   if sum(x['votes'].values())!=x['statistics']['valid_votes'] or x['statistics']['valid_votes']+x['statistics']['invalid_votes']!=x['statistics']['ballots_cast'] or x['statistics']['ballots_cast']>x['statistics']['registered_voters']:problems.append(('arithmetic',x))
  if problems or dict(vv)!=u['candidateVotes'] or dict(ss)!=u['statistics'] or set(u['evidenceMappedStations'])!=set(positive):
   held.append([ballot,u['town'],u['rawVillageLabel'],'scope_or_totals_disagreement',problems,dict(vv),u['candidateVotes'],dict(ss),u['statistics'],positive,u['evidenceMappedStations']]);continue
  overlaps=[]
  for foo in d.values():
   if foo['townOfficial']==u['town'] and any(st in positive for st in foo.get('stationIds',[])): overlaps.append(foo['id'])
  r_over=[]
  for rr in r.values():
   for v in rr:
    ids=[x.get('station') for x in v['stationEvidence']]
    if set(ids)&set(x['station']for x in hits):r_over.append((v.get('reportingKey'),ids,v['originalMembers']))
  # Keep original scopes with existing reporting records distinct. Do not publish until transfer and parent checks.
  out.append({'ballot':ballot,'town':u['town'],'name':u['rawVillageLabel'],'members':sorted(members),'votes':dict(vv),'stats':dict(ss),'stations':hits,'scopeEvidence':{x:scope[x]for x in positive},'formalOverlaps':overlaps,'reportingOverlaps':r_over})
json.dump({'candidate':out,'held':held},open('807-remaining-proof.json','w'),ensure_ascii=False,indent=1)
print('ready evidence',len(out),'no formal station overlap',sum(not x['formalOverlaps']for x in out),'no reporting overlap',sum(not x['reportingOverlaps']for x in out),'vote cells',sum(len(x['votes'])for x in out),'stats',4*len(out),'held',len(held))
print(C.Counter((x['ballot'],bool(x['reportingOverlaps']),len(x['members'])==1)for x in out));print([(x[0],x[1],x[2],x[3])for x in held])
