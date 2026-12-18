"""Read-only filter for #873 remaining scopes: original printed label vs cross-source rollups."""
import gzip, hashlib, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path

repo, inp=map(Path,sys.argv[1:])
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
input_file=inp/'remaining-reporting-layer-receipt.json.gz'
assert digest(input_file)=='07011a18e5aad072219218ecc80fb3f3b4913b2ea28c197222d1d9c55ca031c9'
groups=json.loads(gzip.decompress(input_file.read_bytes()))['groups']
index=repo/'assets/village-precincts/2026-council-indigenous-11-district-intake.json'
catalog=json.loads(index.read_bytes())
variantpath=inp/'scoped-variants.ndjson'
assert digest(variantpath)=='2b00c4fe4207442a321be8b6c0a2e4b1175fad0c124904b338b0a89f669525a9'
variants=[json.loads(l) for l in variantpath.read_text().splitlines()]
station_index={}
by_subscope=defaultdict(list)
by_area=defaultdict(list)
def label(s):return tuple(sorted({re.sub(r'\s+','',t) for t in re.split(r'[、，,\n]+',s) if t.strip()}))
def at(r):
    return [r['sourceLocator'],r.get('originalLabels') or r['originalVillageLabel'].splitlines()]
sources={}
for k,z in catalog['groups'].items():
    f=repo/z['file'];assert digest(f)==z['sha256']
    sources[k]={'path':z['file'],'sha256':z['sha256']}
    b=k.split(':')[-1]
    for r in json.loads(f.read_bytes())['stations']:
        key=b,r['contestId'],r['station'];assert key not in station_index
        station_index[key]=r
        area=b,r['contestId'],r['townOfficial']
        by_area[area].append(r)
        by_subscope[(*area,label(r['originalVillageLabel']))].append(r)
reported=defaultdict(list)
targets={(g['ballot'],g['contest'],g['town']) for g in groups}
for p in sorted((repo/'assets/village-precincts').glob('2026-council-reporting-*.json')):
    x=json.loads(p.read_bytes())
    if not isinstance(x.get('units'),list) or not x.get('ballot'):continue
    for u in x['units']:
        key=x['ballot'],u['contestId'],u.get('townOfficial')
        if key not in targets:continue
        ids=frozenset(r['station'] for r in u.get('stationEvidence',[]))
        m=frozenset(u['originalMembers'])
        rkey=u.get('reportingKey') or hashlib.sha256(json.dumps([u['electionDate'],u['contestId'],u.get('townOfficial'),sorted(m)],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()[:24]
        reported[key].append((ids,m,rkey,p.name))
tot=Counter()
out=[]
used=set()
for g in groups:
    b,c,t=g['ballot'],g['contest'],g['town']
    area=b,c,t
    expected=label('、'.join(g['originalMembers']))
    aliases={}
    variant=None
    if tuple(g['group']) in (('scoped-variants.ndjson',1),('scoped-variants.ndjson',2)):
        variant=variants[g['group'][1]-1]
        assert (variant['countyCode'],variant['town'])==(g['county'],t)
        assert variant['focusStation'] in g['originalStations'] and len(g['originalStations'])==1
        assert variant['ballot']=={'plains':'03','mountain':'02'}[b]
        assert {x['name'] for x in variant['cecBallotScopeRows']}==set(expected)
        assert all(x['station']==variant['focusStation'] and x['code']==variant['directoryCodes'][x['name']] for x in variant['cecBallotScopeRows'])
        aliases={variant['officialWorkbookOldLabel']:variant['directoryLabel']}
    def same_labels(txt): return tuple(sorted({aliases.get(n,n) for n in label(txt)}))

    originals=[]
    uniq=set()
    calc_stats=Counter()
    calc_votes=Counter()
    for n in g['originalStations']:
        k=b,c,n;assert k not in used;used.add(k)
        r=station_index[k];assert r['townOfficial']==t and r['unitId'] is None
        originals.append(r)
        uniq.add(same_labels(r['originalVillageLabel']))
        calc_stats.update(r['statistics']);calc_votes.update({v[0]:v[2] for v in r['votes']})
    assert dict(calc_stats)==g['originalStatistics'] and dict(calc_votes)==g['originalCandidateControl']
    exact_print=uniq=={expected}
    exact_station_ids={r['station'] for r in by_area[area] if same_labels(r['originalVillageLabel'])==expected}==set(g['originalStations'])
    ids=set(g['originalStations'])
    overlap={(k,file) for s,m,k,file in reported[area] if s&ids or m.intersection(expected)}
    positive_elsewhere=[r['station'] for r in by_area[area] if r['statistics']['registered_voters'] and set(expected).intersection(same_labels(r['originalVillageLabel'])) and r['station'] not in ids]
    if exact_print and exact_station_ids and not overlap and not positive_elsewhere:
        tag='potential_standalone_original_reporting_unit'
    elif exact_print and exact_station_ids:
        tag='exact_label_with_other_overlap_or_joint_scope'
    else:
        tag='arithmetic_rollup_of_different_original_station_scopes' if len(uniq)>1 else 'other_unresolved_single_print_scope'
    tot[tag]+=1
    out.append(dict(researchLocator=g['group'],ballot=b,contest=c,town=t,researchMembers=expected,classification=tag,
                    originalLabels=[dict(station=r['station'],label=r['originalVillageLabel'],source=at(r)) for r in originals],
                    currentReportingOverlap=sorted(overlap),positiveStationsOutside=positive_elsewhere,variantScopeEvidence=variant['cecBallotScopeRows'] if variant else [],candidateStatistics=dict(calc_stats),candidateVoteControls=dict(calc_votes),
                    maySplit=False,mayTreatAsAdditionalVotes=False))
assert len(out)==34 and len(used)==155
print(json.dumps(dict(schemaVersion=1,baselineMain='bb9bbd2fff637dba370366492ae85c8073a168aa',
 fixedResearchHead='284f0e4dad8af4afcd24830d82387af3abb6393e',inputSha256=digest(input_file),
 sourceFile=str(index.relative_to(repo)),sourceSha256=digest(index),relevantStationFiles=sources,
 scopedVariantSha256=digest(variantpath),groups=len(out),stationControls=len(used),classification=tot,scopeRecords=out,netNewVotes=0,closureApproved=False),ensure_ascii=False,indent=2))
