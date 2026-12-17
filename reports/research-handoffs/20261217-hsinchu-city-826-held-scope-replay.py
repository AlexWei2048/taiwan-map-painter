#!/usr/bin/env python3
"""Resolve rather than split #826's fifteen held #761 village rows.
Pass a directory with the fixed main inputs named by FILES in the receipt.
No mapping is inferred from polling station location or from a different ballot.
"""
import collections
import gzip
import hashlib
import json
from pathlib import Path
import sys

base=Path(sys.argv[1])
def read(k):
    return json.loads((base/(k+'.json')).read_bytes())
def gz(k):
    return json.loads(gzip.decompress((base/(k+'.json.gz')).read_bytes()))
def sha(k):
    return hashlib.sha256((base/(k+'.json')).read_bytes()).hexdigest()

def series(ballot):
    code='p' if ballot=='plains' else 'm'
    grouping={d['deptCode']:{x['liName']:x['tboxs'] for x in d['lis']}
              for d in read('s'+code)['depts']}
    stations={x['station']:x for x in read(ballot)['stations']}
    units=read('live'+ballot)['units']
    published=read('out'+ballot)['units']
    return grouping,stations,units,published

series_by={k:series(k) for k in ('plains','mountain')}
keys=('registered_voters','ballots_cast','valid_votes','invalid_votes')
dept_codes={'東區':'010','北區':'020','香山區':'030'}
holds=gz('held')
review=[]
for r in holds:
    ballot='plains' if r['contestId'].endswith(':06') else 'mountain'
    grouping,stations,units,_=series_by[ballot]
    (village,)=r['originalMemberLabels']
    print_ids=[x['station'] for x in r['worksheetRows']]
    for p in r['worksheetRows']:
        s=stations[p['station']]
        assert s['contestId']==r['contestId'] and s['townOfficial']==r['town']
        assert all(s['statistics'][k]==0 for k in keys)
        assert s['sourceLocator']['row'] in p['excelRows']
    cec_scope=grouping[dept_codes[r['town']]][village]
    positive=[x for x in cec_scope if stations[x['tboxNo']]['statistics']['registered_voters']>0]
    assert positive
    groups=[g for g in units if g['contestId']==r['contestId'] and g['townOfficial']==r['town'] and
            g['unitType']=='combined' and village in g['nameOfficial'].split('、') and
            set(a['tboxNo'] for a in positive)<=set(g['stationIds'])]
    (group,)=groups
    assert group['statistics']['registered_voters']>0
    assert group['statistics']=={k:sum(stations[p]['statistics'][k] for p in group['stationIds']) for k in keys}
    assert sum(v[1] for v in group['votes'])==group['statistics']['valid_votes']
    review.append({'ballot':ballot,'contestId':r['contestId'],'town':r['town'],'village':village,
                   'printedZeroStations':print_ids,'worksheetRows':r['worksheetRows'],
                   'officialSameBallotPositiveScope':[{'station':x['tboxNo'],'explicitScope':x['ScopeLiName']} for x in positive],
                   'publishedCombinedUnitId':group['id'],'publishedCombinedName':group['nameOfficial'],
                   'publishedCombinedStatistics':group['statistics'],
                   'decision':'retain_printed_station_zeros_and_published_combined_unit_never_emit_whole_village_zero'})
unique={(x['ballot'],x['publishedCombinedUnitId']):x['publishedCombinedStatistics'] for x in review}
assert len(review)==15 and len(unique)==8 and sum(x['valid_votes'] for x in unique.values())==47

zero_keys=lambda r:(r['contestId'],r['town'],tuple(r['originalMemberLabels']),tuple(p['station'] for p in r['worksheetRows']))
zs=set(zero_keys(r) for r in gz('zero'))
public_zero_keys=set()
public_group_counts={}
for k,(_,stations,groups,rows) in series_by.items():
    pv=ps=0
    for g in groups:
        ids=g['stationIds']
        assert g['statistics']=={f:sum(stations[p]['statistics'][f] for p in ids) for f in keys}
        votes=collections.Counter()
        for p in ids:
            for cid,_,val,_ in stations[p]['votes']:
                assert type(val) is int
                votes[cid]+=val
        assert votes==dict(g['votes'])
        pv+=len(g['votes']);ps+=len(keys)
    public_group_counts[k]={'groups':len(groups),'candidateFields':pv,'statisticsFields':ps}

    assert len(rows)==(8 if k=='plains' else 6)
    for r in rows:
        assert all(r['statisticsAfter'][name]==0 for name in keys)
        public_zero_keys.add((r['contestId'],r['townOfficial'],tuple(r['originalMembers']),tuple(q['station'] for q in r['stationEvidence'])))
assert public_zero_keys==zs
assert len(zs)==14 and not (zs&set(map(zero_keys,holds)))
liveproof={}
for k in ['liveplains','livemountain','outplains','outmountain']:
    if (base/('page-'+k+'.json')).exists():
        assert (base/('page-'+k+'.json')).read_bytes()==(base/(k+'.json')).read_bytes()
        liveproof[k]=sha(k)
result={'review':review,'counts':{'heldOriginalRows':len(review),'existingCombinedUnits':len(unique),
         'distinctCombinedValidVotes':sum(x['valid_votes'] for x in unique.values()),
         'unchangedAlreadyPublishedOriginalZeroGroups':len(zs),'formalIncrement':0},
         'matchedPublishedGroups':public_group_counts,'exactPublicSha256':liveproof}
print(json.dumps(result,ensure_ascii=False,indent=2))
