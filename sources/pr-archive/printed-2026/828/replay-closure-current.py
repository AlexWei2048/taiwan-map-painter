import json,gzip,hashlib,collections as C
from pathlib import Path
S='ea835139ec74680772609291e88a9c19685d161b'
H='25b7ae503cfc557424194bf046707fe936aa8cfe'
J=lambda p:json.loads(Path(p).read_bytes())
ZG=lambda p:json.loads(gzip.open(p).read())
sha=lambda d:hashlib.sha256(d).hexdigest()
sha1=lambda data:hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()
F='registered_voters ballots_cast valid_votes invalid_votes'.split()
def key(u):return u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers']))
def value(u):
 return u['statisticsAfter'],u['candidateVotesControlOnly'],sorted((e['station'],e.get('sheet',e.get('worksheet')),tuple(e.get('rows',e.get('excelRows')))) for e in u['stationEvidence'])
files={'t-plains.json':'assets/village-precincts/2026-council-reporting-67000-plains-positive-originals.json','t-mountain.json':'assets/village-precincts/2026-council-reporting-67000-mountain-positive-originals.json','y-plains.json':'assets/village-precincts/2026-council-reporting-68000-plains.json','y-mountain.json':'assets/village-precincts/2026-council-reporting-68000-mountain.json','c-plains.json':'assets/village-precincts/2026-council-reporting-10007-plains.json','c-mountain.json':'assets/village-precincts/2026-council-reporting-10007-mountain.json','manifest.json':'assets/village-elections/manifest.json'}
public=[]
for f,p in files.items():
 b=Path(f).read_bytes();assert b==Path('live-'+f).read_bytes()
 public.append(dict(path=p,sha256=sha(b),blob=sha1(b)))
by={f:{key(u):u for u in J(f)['units']} for f in files if f!='manifest.json'}
assert all(len(by[f])==len(J(f)['units']) for f in by)
model={a:{**by[a+'-plains.json'],**by[a+'-mountain.json']} for a in 'tyc'}
assert [len(model[a]) for a in 'tyc']==[241,269,408]
def matches(u,v):
 assert key(u)==key(v) and value(u)==value(v)
 assert v['unitId'] is None and v.get('mappingNotProposed',v.get('legalMappingNotProposed')) is True
 assert v['scopeStatus']=='original_printed_reporting_unit_not_legal_village_mapping' and v.get('boundaryNotProposed',True) is True
for a,n in [('t',227),('y',269)]:
 old=ZG(a+'-base.gz');assert len(old)==n and len({key(u) for u in old})==n
 for u in old:matches(u,model[a][key(u)])
told={key(u) for u in ZG('t-base.gz')}
x=J('west-candidate.json');ten=J('ten-candidate.json')['units']
assert len(ten)==10
mine=set()
for u in [x]+ten:
 k=key(u)
 assert k not in told|mine
 matches(u,model['t'][k]);mine.add(k)
assert len(mine)==11 and len(set(model['t'])-told-mine)==3
z=ZG('holds.gz')
assert len(z['rows'])==220
assert z['summary']=={'ten_same_values_as_prior_evidence_no_vote_change':10,'positive_same_ballot_destination_no_village_zero':202,'same_published_alias_do_not_reimport':6,'candidate_combined_printed_scope':1,'alias_verified_positive_destination':1}
d=J('scope.json');aa=C.Counter()
for e in d['records']:
 u=e['unit'];a='y' if u['countyCode']=='68000' else 'c'
 assert u['countyCode'] in ('68000','10007')
 matches(u,model[a][key(u)]);aa[a]+=1
assert aa=={'y':2,'c':6}
mv=J('manifest.json')
for entry in mv['datasets']:
 if entry['id'] in ('2026-council-plains','2026-council-mountain'):
  assert not any(y['code'] in ('67000','68000','10007') for y in entry['counties'])
M={'baselineMain':S,'fixedResearchHead':H,'onlineExact':public,'verified':{'tainanOldGroups':227,'taoyuanOldGroups':269,'tainanAddedWest':1,'tainanAddedTen':10,'tainanIndependentAliasGroups':3,'taoyuanScopeCorrectionsCovered':2,'changhuaScopeCorrectionsCovered':6,'tainanPrintedNow':241,'taoyuanPrintedNow':269,'changhuaPrintedReferenceOnly':408,'nonzeroDestinationsNoWholeVillageZero':203,'priorAliasDuplicateAuditRows':6},'netNewStatFieldsThisArchive':0,'netNewVotes':0,'scope':'The original printed report handoff is fully accounted for; no legal village assignments, boundaries, station vote reimport, or #832 Beidou scope resolution.'}
Path('review-proof.json').write_text(json.dumps(M,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(M,ensure_ascii=False))
