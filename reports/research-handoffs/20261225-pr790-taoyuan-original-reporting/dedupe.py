import json,gzip,hashlib,zipfile
p=json.load(gzip.open('candidate.json.gz','rt'))['ready']; original=json.load(gzip.open('original.gz','rt'))
prod={u['id']:u for b in ['plains','mountain'] for u in json.load(open('production-'+b+'.json'))['units']};formal=[u for b in ['plains','mountain'] for u in json.load(open(b+'.json'))['units']]
matched=[]
for q in p:
 o=q['original'];key=f"{o['electionDate']}:{o['contestId']}:{o['town']}:{o['rawVillageLabel']}";u=prod[key];assert u['statistics']==o['fullyMappedStatistics'] and dict(u['votes'])==o['candidateVotes'];matched.append(key)
F={(x['contestId'],x['town'],tuple(sorted(x['memberVillages']))):x for x in original if x['fullyMappedStatistics'] is None}
for u in formal:
 k=(u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers'])));assert F[k]['candidateVotes']==u['candidateVotesControlOnly']
assert len(matched)==788 and len(formal)==269 and len(prod)==816
six=[]
for b,stations in [('plains',['0483','1190']),('mountain',['1268','0483','1190','1415'])]:
 for st in stations:
  ids=[u['id'] for u in prod.values() if u['districtCode']==('13' if b=='plains' else '14') and st in u.get('stationIds',[])]
  matches=[{'originalMembers':u['originalMembers'],'town':u['townOfficial'],'stats':u['statisticsAfter'],'stationEvidence':u['stationEvidence']} for u in formal if u['ballot']==b and st in [x['station'] for x in u['stationEvidence']]]
  assert not ids and len(matches)==1
  six.append(dict(ballot=b,station=st,reportingOnly=True,group=matches[0]))
print("788 data groups 3152 stats 5444 vote controls exact; 269 additional original-printed groups match controls; 28 later formal groups remain separate; six disputed stations remain reporting-only")
