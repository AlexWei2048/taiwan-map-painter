import collections as C,gzip,hashlib,json,pathlib,re
p=pathlib.Path('.')
def read(n):
 b=(p/n).read_bytes()
 return json.loads(gzip.decompress(b) if n.endswith('.gz') else b)
def norm(s):
 if isinstance(s,list):s=''.join(s)
 return tuple(sorted(set(x.strip() for x in re.split('[、，,\n]',s) if x.strip())))
plans=[('10017','plains','k.json.gz'),('10017','mountain','k.json.gz'),('10010','mountain','c.json.gz')]
proof=[];summaries={}
for county,b,fp in plans:
 k=f'{county}:{b}'
 research={r['station']:r for r in read(fp) if r['electorate']==b}
 source=read(f'2026-council-{b}-{county}.json')
 formal={r['station']:r for r in source['stations']}
 assert research.keys()==formal.keys()
 prior={};published={}
 for file in p.glob(f'2026-council-reporting-{county}-{b}*.json'):
  for x in read(file.name)['units']:
   ky=(x['contestId'],x['townOfficial'],tuple(sorted(x['originalMembers'])))
   if ky in prior: assert prior[ky]['statisticsAfter']==x['statisticsAfter']
   prior[ky]=x
   for s in x['stationEvidence']:
    ss=s['station'];published.setdefault(ss,set()).add(ky)
 printed=C.defaultdict(list)
 for sid,r in formal.items():
  x=research[sid]
  assert r['unitId'] is None and x['statistics']==r['statistics']
  v={a[0]:a[2] for a in r['votes']}
  if x['candidateVotes'] is None: assert x['statistics']['registered_voters']==0
  else: assert all(v.get(key)==value for key,value in x['candidateVotes'].items())
  y=norm(r['originalVillageLabel'])
  assert y
  printed[r['contestId'],r['townOfficial'],y].append((sid,r,x))
 c=C.Counter()
 for ky,m in printed.items():
  positive=[(sid,r,x) for sid,r,x in m if r['statistics']['registered_voters']>0]
  if ky in prior:
   c['published_key']+=1;continue
  if any(published.get(sid) for sid,r,x in m):
   c['different_existing_reporting_or_partial_overlap']+=1;continue
  if not positive:
   c['zero_group_not_reopened']+=1;continue
  if any(x['scopeState'] not in ('one_village','combined_villages','official_sources_agree','explicit_bulletin_no_online_scope') for sid,r,x in positive):
   c['held_missing_or_conflict']+=1;continue
  member=lambda x:tuple(sorted(i.get('name',i.get('village')) for i in x.get('members',x.get('scopeMembers',[]))))
  if any(member(x)!=ky[2] for sid,r,x in positive):
   c['held_scope_name_discrepancy']+=1;continue
  stat=C.Counter();votes=C.Counter()
  for sid,r,x in m:
   stat.update(r['statistics']);votes.update({a[0]:a[2] for a in r['votes']})
  assert stat['valid_votes']==sum(votes.values()) and stat['ballots_cast']==stat['valid_votes']+stat['invalid_votes']
  rec=dict(countyCode=county,ballot=b,contest=ky[0],town=ky[1],members=ky[2],grain='same_original_label_rows_in_CEC_station_workbook_not_legal_village_mapping',printedRows=[dict(station=sid,sourceLocator=r['sourceLocator'],printedLabel=r['originalVillageLabel'],sourceStatus=x['scopeState']) for sid,r,x in m],statistics=dict(stat),candidateControlOnly=dict(votes),doNotTransferVotes=True,assumeCompleteVillage=False,requiresPublicationReview=True)
  proof.append(rec);c['eligible_candidate_groups']+=1;c['candidate_station_rows']+=len(m);c['candidate_positive_rows']+=len(positive);c['candidate_used_valid_votes']+=stat['valid_votes'];c['combined']+=len(ky[2])>1
 summaries[k]=dict(c)
print(json.dumps(summaries,ensure_ascii=False,indent=2))
out=dict(status='candidate_only_no_mutation',base='ff3e3f72e3498f741b21f8bc86f24aab9ea9351b',keys=summaries,records=proof,datasets=[{'file':q.name,'sha256':hashlib.sha256(q.read_bytes()).hexdigest()} for q in sorted(p.glob('*.json*')) if q.name!='candidates.json'])
(p/'candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')


assert all(len(q['printedRows'])>=2 for q in out['records']), 'unexpected singleton'
summary={}
for q in out['records']:
 k=q['countyCode']+':'+q['ballot']
 a=summary.setdefault(k,dict(groups=0,stationRows=0,validControl=0,combined=0))
 a['groups']+=1;a['stationRows']+=len(q['printedRows']);a['validControl']+=q['statistics']['valid_votes'];a['combined']+=len(q['members'])>1
print('REMAINING',json.dumps(summary,ensure_ascii=False,sort_keys=True))
