import json,gzip,collections,re,html
def load(p):return json.load(open(p+'.json'))
ell=gzip.open('excluded-recheck.json.gz')
rows=json.load(ell)['rows']
def clean(s):return html.unescape(re.sub('<[^>]+>','',s)).strip()
def vcode(s):return s.translate(str.maketrans({'臺':'台','里':'里','裡':'里'}))
indexes={}
for b in ['plains','mountain']:
 st={r['station']:r for r in load('stations'+b)['stations'] if r['countyCode']=='64000'}
 assert len(st)==2089
 idx={}
 for d in load('cec'+b)['depts']:
  towns={st[x['tboxNo']]['townOfficial'] for l in d['lis'] for x in l['tboxs']}
  (town,)=towns
  for l in d['lis']:
   idx[(town,vcode(l['liName']))]=(d['deptCode'],l['liCode'],[{**{k:x[k] for k in ('tboxNo','ScopeLiName')},'scope':clean(x['ScopeLiName'])} for x in l['tboxs']])
 indexes[b]=(idx,st)
out=[]
for r in rows:
 if r['exclusionReason']!='official_explicit_zero_no_exact_prior_reporting_key':continue
 b=r['electorate'];idx,st=indexes[b]; hold=[x['station'] for x in r['originalWorksheetSources']]
 towns={st[x]['townOfficial'] for x in hold};(town,)=towns
 assert all(st[x]['contestId']==r['contestId'] and all(v==0 for v in st[x]['statistics'].values()) for x in hold)
 statuses=[]; members=[]
 for v in r['originalMembers']:
  hit=idx.get((town,vcode(v)))
  if not hit:
   statuses.append('unmatched_name');members.append({'village':v});continue
  d,li,scope=hit
  inc=[x for x in scope if '不含' not in x['scope']]
  xset={x['tboxNo'] for x in inc}; positive=[{**x,'statistics':st[x['tboxNo']]['statistics']} for x in inc if st[x['tboxNo']]['statistics']['registered_voters']>0 ]
  status=('positive_destination' if positive else 'no_inclusive_scope' if not xset else
          'same_printed_stations_all_zero' if xset==set(hold) else 'different_zero_station_scope')
  statuses.append(status);members.append({'village':v,'cecTownId':d,'cecVillageId':li,'class':status,'voterScope':scope,'positiveDestinations':positive})
 s=('contains_positive_destination' if 'positive_destination' in statuses else 'unmatched_name' if 'unmatched_name' in statuses else 'no_inclusive_scope' if 'no_inclusive_scope' in statuses else 'same_printed_station_scope_all_zero' if set(statuses)=={'same_printed_stations_all_zero'} else 'different_zero_station_scope')
 out.append({'ballot':b,'contestId':r['contestId'],'town':town,'printedZeroStations':hold,'worksheetLocations':r['originalWorksheetSources'],'status':s,'members':members})
print(collections.Counter(r['status'] for r in out));print(collections.Counter((r['ballot'],r['status']) for r in out))
print('examples',[(r['ballot'],r['town'],r['printedZeroStations'],[(i['village'],[x['tboxNo'] for x in i.get('positiveDestinations',[])]) for i in r['members']]) for r in out if r['status']=='contains_positive_destination'][:25])
json.dump(out,open('classify-result.json','w'),ensure_ascii=False,indent=2)
assert len(out)==217 and all(len(r['members'])==1 and r['status']=='contains_positive_destination' for r in out)
def key(v):
 return (v['ballot'],v['contestId'],v['townOfficial'],tuple(v['originalMembers']),tuple((s['station'],tuple(s['rows'])) for s in v['stationEvidence']))
candidate=json.load(gzip.open('candidate-original-reporting-units-v2.json.gz'))
base_report={key(x):x for i in ['plains','mountain'] for x in load(i)['units']}
assert len(base_report)==len(candidate)==589 and set(base_report)=={key(x) for x in candidate}
assert all(x['statisticsAfter']==base_report[key(x)]['statisticsAfter'] and x['candidateVotesControlOnly']==base_report[key(x)]['candidateVotesControlOnly'] for x in candidate)
for row in rows:
 if row['exclusionReason']=='glyph_original_reviewed_separately_871':
  b=row['electorate']
  assert indexes[b][1]['0635']['statistics']==row['statistics']
assert len(rows)-len(out)==4
assert any(x['originalMembers']==['廍後里'] and x['stationEvidence'][0]['station']=='0635' and all(v==0 for v in x['statisticsAfter'].values()) for x in load('mountain-expanded')['units'])
uniq={(r['ballot'],r['contestId'],x['tboxNo']):x['statistics'] for r in out for v in r['members'] for x in v['positiveDestinations']}
unique_zero={(r['ballot'],r['contestId'],st) for r in out for st in r['printedZeroStations']}
assert len(uniq)==99 and sum(x['valid_votes'] for x in uniq.values())==396 and len(unique_zero)==281
