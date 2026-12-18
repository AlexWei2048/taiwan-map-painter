import collections as C,gzip,hashlib,json,pathlib,re
P=pathlib.Path
def read(p):
 p=P(p);return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def plain(s):return s.strip()
def names(s):return tuple(sorted({plain(x) for x in s if x.strip()}))
def raw(s):return names(re.split(r'[、，,／/\n]',s))
def key(c,t,m):return (c,plain(t),names(m))
old=read('village-original-votes-and-evidence.json.gz')
sources=read('station-scope-evidence.json.gz')
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
stv={(o['contestId'],o['station']):o for e in ['plains','mountain'] for o in read('2026-council-'+e+'.json')['stations'] if o['countyCode']=='10002'}
ss={(x['contestId'],x['station']):x for x in sources}
published=[u for e in ['plains','mountain'] for u in read('2026-council-reporting-10002-'+e+'-820-original-expanded.json')['units']]
assert len(stv)==len(ss)==872 and len(published)==261
votes=lambda s:{k:n for k,_,n,_ in s['votes']}
assert all(v['statistics']==ss[k]['statistics'] and votes(v)==ss[k]['candidateVotes'] for k,v in stv.items())
pk={key(x['contestId'],x['townOfficial'],x['originalMembers']):x for x in published}
ps={(u['contestId'],x['station']) for u in published for x in u['stationEvidence']}
assert len(pk)==261
buckets=C.defaultdict(list)
def classify(x):
 c=x['contestId']; t=x['town']; ms=names(x['memberVillages']); k=key(c,t,x['memberVillages'])
 stations=x['evidenceMappedStations']; rows=[stv[(c,s)] for s in stations]; copies=[ss[(c,s)] for s in stations]
 if k in pk:
  u=pk[k]
  return 'already_same_key_and_values' if x['statistics']==u['statisticsAfter'] and x['candidateVotes']==u['candidateVotesControlOnly'] else 'existing_key_different_grain_or_values'
 if {(c,s) for s in stations}&ps:return 'existing_station_overlap'
 if any(u['contestId']==c and plain(u['townOfficial'])==plain(t) and set(names(u['originalMembers']))&set(ms) for u in published):return 'overlapping_labels_different_group_held'
 if not rows or any(plain(r['townOfficial'])!=plain(t) for r in rows):return 'unverified_county_or_town'
 if any(raw(r['originalVillageLabel'])!=ms for r in rows):return 'different_original_printed_labels_held'
 if any(r.get('holdReason') or names(r.get('scopeMembers',[]))!=ms for r in copies):return 'ballot_scope_unconfirmed'
 allprinted={r['station'] for (ci,s),r in stv.items() if ci==c and plain(r['townOfficial'])==plain(t) and raw(r['originalVillageLabel'])==ms}
 if allprinted!=set(stations):return 'only_subset_of_original_printed_group'
 if any(ci==c and r['station'] not in stations and plain(r['townOfficial'])==plain(t) and r['statistics']['registered_voters']>0 and set(raw(r['originalVillageLabel']))&set(ms) for (ci,s),r in stv.items()):return 'different_positive_printed_unit_shares_member'
 cnt=C.Counter()
 for r in rows:cnt.update(votes(r))
 if dict(cnt)!=x['candidateVotes'] or {f:sum(r['statistics'][f] for r in rows) for f in F}!=x['statistics']:return 'nonmatching_values'
 if x['statistics']['registered_voters']==0:return 'zero_label_needs_separate_review'
 return 'exact_candidate_grain_positive'
for x in old:
 if x['statistics'] is not None:buckets[classify(x)].append(x)
print({q:(len(v),dict(C.Counter(x['contestId'] for x in v)),sum(x['statistics']['valid_votes'] for x in v)) for q,v in buckets.items()})
for k,v in buckets.items():
 print(k,[(x['town'],x['memberVillages'],x['evidenceMappedStations']) for x in v[:9]])
print('formal key intersections all',sum(key(x['contestId'],x['town'],x['memberVillages']) in pk for x in old))
import sys
def sha(p):return hashlib.sha256(P(p).read_bytes()).hexdigest()
cats={k:len(v) for k,v in buckets.items()}
assert cats=={'exact_candidate_grain_positive':149,'only_subset_of_original_printed_group':44,'existing_key_different_grain_or_values':1}
seen=set(); units=[]
for x in buckets['exact_candidate_grain_positive']:
 c=x['contestId'];ss0=x['evidenceMappedStations']; assert len(ss0)==len(set(ss0))
 rg=[]
 for sta in ss0:
  ident=(c,sta);assert ident not in seen and ident not in ps;seen.add(ident)
  p=stv[ident];rg.append({'station':sta,'sheet':p['sourceSheet'],'rows':[p['sourceRow']]+p.get('continuationRows',[]),'rawPrintedLabels':p['originalVillageLabel'],'scopeEvidence':ss[ident]['ballotScopeSource']})
 units.append({'contestId':c,'ballot':x['electorate'],'townOfficial':x['town'],'originalMembers':x['memberVillages'],'sourceText':x['rawVillageLabel'],'statisticsCandidate':x['statistics'],'candidateVotesControlOnly':x['candidateVotes'],'stationEvidence':rg,'mappingNotProposed':True,'boundaryNotProposed':True,'allocateToMembers':False,'existingProductionValue':None})
summary={'counts':cats,'districts':dict(C.Counter(x['contestId'] for x in units)),'groups':len(units),'fieldsProposed':len(units)*4,'existingValidVotesControl':sum(x['statisticsCandidate']['valid_votes'] for x in units),'uniqueStationsBallotContest':len(seen),'multiMemberGroups':sum(len(x['originalMembers'])>1 for x in units),'newVotes':0,'newMappings':0,'newBoundaries':0}
receipt={'schemaVersion':1,'status':'independent_reconciliation_candidate_not_released','base':'982a5f51c6a46c2aea1587c722bc31d521364968','researchPR':807,'researchHead':'7f5df6a0cc62024431deef97d450a46dfbc3d7c8','electionDate':'2026-11-28','countyCode':'10002','scope':'positive original printed same-member groups, not statutory village boundaries','dependencies':{p:sha(p) for p in ['village-original-votes-and-evidence.json.gz','station-scope-evidence.json.gz','2026-council-plains.json','2026-council-mountain.json','2026-council-reporting-10002-plains-820-original-expanded.json','2026-council-reporting-10002-mountain-820-original-expanded.json']},'precinctRowsVerified':872,'productionGroupsNotReimported':261,'analysis':summary,'candidates':units,'held':[{'reason':k,'contestId':x['contestId'],'town':x['town'],'members':x['memberVillages'],'evidenceMappedStations':x['evidenceMappedStations'],'statistics':x['statistics']} for k,v in buckets.items() if k!='exact_candidate_grain_positive' for x in v],'remaining':['44 candidate scopes are incomplete relative to all original printed positions sharing the member set. Do not use as whole-member statistics.','The one existing key with different grain in 三星鄉 is not overwritten.','The 149 groups and existing valid votes are source reporting only. No legal geometry or allocated votes. Check latest main keys and station disjointness before release.']}
if '--write' in sys.argv:
 P('807-original-reporting-scope-candidate.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(summary,ensure_ascii=False))
