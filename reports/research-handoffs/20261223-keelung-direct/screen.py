import json,glob,collections as C,xlrd,re,html
W=xlrd.open_workbook('keelung.xls')
def integer(x):return int(str(x).replace(',',''))
def norm(v):return html.unescape(re.sub('<[^>]+>','',v))
out=[];held=[];existing=[]
for b,dix,src in [('plains',8,'03'),('mountain',9,'02')]:
 cid='council:10017:'+str(dix).zfill(2)
 f=json.load(open('/tmp/review2000/10017-'+b+'.json'))
 formal={(u['townOfficial'],tuple(sorted(u.get('printedVillageLabels',u['nameOfficial'].split('、'))))):u for u in f['units']}
 archive=C.defaultdict(dict)
 for p in glob.glob('/tmp/review2000/2026-council-reporting-10017-'+b+'*.json'):
  for u in json.load(open(p))['units']:
   k=(u['townOfficial'],tuple(sorted(u['originalMembers'])))
   a=u.get('reportingKey') or str([(x.get('station'),x.get('rows'))for x in u['stationEvidence']])
   archive[k][a]=u
 s=W.sheet_by_name(f'第{dix}選舉區');n=len([x for x in f['candidates']if x['contestId']==cid]);roster={str(x['number']):x['id']for x in f['candidates']if x['contestId']==cid};ids=[roster[s.cell_value(2,3+j).split('\n')[0].strip()]for j in range(n)]
 rows=[];town=None;prev=None
 for i in range(5,s.nrows):
  row=s.row_values(i);t,m,station=row[:3]
  if t.strip():town=t.strip()
  if str(station).strip().isdigit():
   st=str(station).zfill(4);prev={'town':town,'station':st,'members':[m.rstrip('、')],'votes':{ids[j]:integer(row[3+j])for j in range(n)},'statistics':dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[integer(row[j])for j in [3+n,4+n,5+n,9+n]])),'rows':[i+1]};rows.append(prev)
  elif not t and m and not any(row[3:]) and prev:prev['members'].append(m.rstrip('、'));prev['rows'].append(i+1)
 scope=C.defaultdict(list)
 for dept in json.load(open('keelung-'+src+'.json'))['depts']:
  for li in dept['lis']:
   for t in li['tboxs']:scope[t['tboxNo']].append({'dept':dept['deptCode'],'code':li['liCode'],'name':li['liName'],'scope':norm(t['ScopeLiName'])})
 for key,values in archive.items():
  town,members=key
  if key in formal:existing.append([b,key]);continue
  if len(members)!=1:held.append([b,key,'combined_not_split']);continue
  hits=[x for x in rows if x['town']==town and set(x['members'])&set(members)]
  if not hits or any(tuple(sorted(x['members']))!=members for x in hits):held.append([b,key,'missing_or_larger_workbook_scope']);continue
  vv=C.Counter();ss=C.Counter()
  for x in hits:vv.update(x['votes']);ss.update(x['statistics'])
  if any(sum(x['votes'].values())!=x['statistics']['valid_votes'] or x['statistics']['valid_votes']+x['statistics']['invalid_votes']!=x['statistics']['ballots_cast'] or x['statistics']['ballots_cast']>x['statistics']['registered_voters']for x in hits):held.append([b,key,'arithmetic']);continue
  bad=[x['station']for x in hits if x['statistics']['registered_voters']>0 and (set(t['name']for t in scope[x['station']])!=set(members) or any(t['scope']!=t['name'] for t in scope[x['station']]))]
  if bad:held.append([b,key,'positive_scope_unresolved_or_relocated',bad]);continue
  stids={x['station']for x in hits};ar=list(values.values());same=[x for x in ar if x['candidateVotesControlOnly']==dict(vv) and x['statisticsAfter']==dict(ss) and {z['station']for z in x['stationEvidence']}==stids]
  if not same:held.append([b,key,'archive_difference']);continue
  conflicts=[]
  for k,v in archive.items():
   if k==key:continue
   for x in v.values():
    if stids&{z['station']for z in x['stationEvidence']}:conflicts.append([k,x.get('reportingKey')])
  for k,u in formal.items():
   if k!=key and (stids&set(u.get('stationIds',[]))or (k[0]==key[0] and members[0] in k[1])):conflicts.append([k,u['id']])
  if conflicts:held.append([b,key,'overlap',conflicts]);continue
  out.append({'ballot':b,'district':dix,'town':town,'name':members[0],'votes':dict(vv),'stats':dict(ss),'stations':hits,'scopeEvidence':{x['station']:scope[x['station']]for x in hits if x['statistics']['registered_voters']>0},'archiveExactKeys':[x.get('reportingKey')for x in same],'archiveOtherKeys':[x.get('reportingKey')for x in ar if x not in same]})
print('candidate',len(out),C.Counter(x['ballot']for x in out),'votes',sum(len(x['votes'])for x in out),'stats',4*len(out),'hold',len(held),C.Counter(x[2]for x in held),'existing',len(existing))
print([(x['ballot'],x['town'],x['name'],x['stats']['registered_voters'])for x in out[:20]])
json.dump({'candidate':out,'held':held,'alreadyFormal':existing},open('keelung-direct-screen.json','w'),ensure_ascii=False,indent=1)
