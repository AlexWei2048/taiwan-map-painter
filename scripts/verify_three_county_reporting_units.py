#!/usr/bin/env python3
"""Main Chat independent, read-only replay of three original reporting-unit packages.

Never assigns a village ID, never modifies production files, never treats a partial
county report as full village coverage. Old partial-value differences are held.
"""
import gzip
import hashlib
import io
import json
import re
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

import xlrd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/three-county-reporting-replay'
BASE = '45cc1b825c298e40649c4dead1d0473e5d9d07f0'
STAGED = '24090fbe71cb0e0bf154d276bcef5c68f92cfbc9'
ZIP_URL = 'https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA = '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
RAW = 'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
BALLOTS = ('plains','mountain')
TWO = '124075eae5ad83d057c92b80f67e87f129db8a81'
TWO_DIR = '2026-tainan-indigenous-official-report-unit-statistics'
CH = 'f586d615ae4529f2efe0f2365e72c9bf2465f03d'
CH_DIR = '2026-changhua-indigenous-official-report-unit-statistics'
# code, head, directory, gzip name, fixed candidate SHA256, XLS SHA256,
# ballots' expected group counts, stations, old differing groups
SPECS = [
 ('67000',TWO,TWO_DIR,'67000-candidate-original-reporting-units-v2.json.gz',
  '18f371c7037d53e34243e2a495e996abc6eba8e4ef629fc4a4f0d2109ad84c40',
  'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047',(109,118),1563,0),
 ('68000',TWO,TWO_DIR,'68000-candidate-original-reporting-units-v2.json.gz',
  '3fe527cb76a2eaf97ef9763c6c6dce7d74630b434cd65b41934a0470149b116f',
  '953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54',(99,170),1479,2),
 ('10007',CH,CH_DIR,'candidate-changhua-reporting-units.json.gz',
  'eff8418a077f4be2201171ea81d8e05311ee093708709be80eebe473c1cab3c9',
  '3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10',(243,165),1087,6),
]
STAGED_BLOBS = {'plains':'38caba621d1056acc6e774a3e0a495db573bde1b',
                'mountain':'1ac5da0ed63c883e05febf19b23e7095f9e10db8'}

def digest(b): return hashlib.sha256(b).hexdigest()
def git_blob(b): return hashlib.sha1(('blob %d\0' % len(b)).encode()+b).hexdigest()
def download(url):
    with urlopen(Request(url,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as res:
        return res.read()
def load(path): return json.loads(path.read_bytes())
def integer(x):
    if isinstance(x, (int,float)):
        assert int(x)==x and x>=0, x
        return int(x)
    assert re.fullmatch(r'\d[\d,]*',str(x)),x
    return int(str(x).replace(',',''))
def unique(rows,key):
    out={}
    for row in rows:
        k=key(row)
        assert k not in out,k
        out[k]=row
    return out
def members(lines):
    names=re.split('[、，,]',''.join(lines).strip('、'))
    assert all(names) and len(names)==len(set(names)),lines
    return tuple(sorted(names))
def save(name,obj):
    raw=(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    (OUT/name).write_bytes(raw)
    return digest(raw)
def check_stats(four,votes):
    a,b,c,d=[four[k] for k in FIELDS]
    assert all(type(x) is int and x>=0 for x in [a,b,c,d,*votes.values()])
    assert sum(votes.values())==c and c+d==b and b<=a

def main():
    assert not OUT.exists(), 'refuse to overwrite prior candidate artifact'
    manifest=load(ROOT/'assets/village-elections/manifest.json')
    queue=unique(load(ROOT/'reports/village-backfill-queue.json')['tasks'],lambda t:t['id'])
    history=load(ROOT/'assets/history-2026.json')
    for code,*_ in SPECS:
        for ballot in BALLOTS:
            ds,=[x for x in manifest['datasets'] if x['id']=='2026-council-'+ballot]
            assert not any(c['code']==code for c in ds['counties']), 'review new formal county shard first'
            t=queue[f'village:2026-council-{ballot}:{code}']
            assert t['state']=='pending' and 'village_statistics' in t['fields']
    staged={}
    for ballot in BALLOTS:
        path=f'assets/village-precincts/2026-council-{ballot}.json'
        blob=download(RAW+STAGED+'/'+path)
        assert git_blob(blob)==STAGED_BLOBS[ballot],path
        data=json.loads(blob)
        assert data['date']=='2026-11-28' and data['ballot']==ballot
        staged[ballot]=unique(data['stations'],lambda s:(s['contestId'],s['station']))
        assert len(staged[ballot])==9988
    archive=download(ZIP_URL)
    assert digest(archive)==ZIP_SHA,'official ZIP changed; do not substitute latest version'
    result=[]; held=[]; summary={}
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        for code,head,folder,name,expected,xhash,n_groups,n_stations,n_hold in SPECS:
            member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
            workbook=z.read(member)
            assert digest(workbook)==xhash,code
            book=xlrd.open_workbook(file_contents=workbook)
            raw={}; groups=defaultdict(set)
            for ballot in BALLOTS:
                contests=[c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]
                assert len(contests)==1,(code,ballot)
                cid=contests[0]['contest_id']; district=int(cid.rsplit(':',1)[1])
                sh=book.sheet_by_name(f'第{district}選舉區')
                roster=unique((c for c in history['candidacies'] if c['contest_id']==cid),lambda c:integer(c['ballot_number']))
                n=len(roster)
                assert [int(sh.cell_value(2,h).split('\n')[0]) for h in range(3,3+n)]==list(range(1,n+1))
                town=None; seen=set(); actual=defaultdict(Counter); printed={}
                for i in range(5,sh.nrows):
                    row=sh.row_values(i)
                    if row[0]:
                        town=row[0]
                        assert not row[2] and town not in printed
                        printed[town]=[integer(x) for x in row[3:n+10]]
                    if not str(row[2]).isdigit(): continue
                    sid=str(row[2]).zfill(4); key=(cid,sid)
                    assert key not in raw and town
                    seen.add(key)
                    values=[integer(x) for x in row[3:n+10]]
                    valid,invalid,cast,uncast,issued,unused,registered=values[n:]
                    assert cast+uncast==issued and issued+unused==registered
                    stats=dict(zip(FIELDS,(registered,cast,valid,invalid)))
                    votes={roster[a]['candidate_id']:values[a-1] for a in range(1,n+1)}
                    check_stats(stats,votes)
                    actual[town].update(dict(enumerate(values)))
                    j=i+1
                    while j<sh.nrows and not sh.cell_value(j,0) and not sh.cell_value(j,2) and sh.cell_value(j,1):
                        assert not any(sh.row_values(j)[3:]),(sh.name,j+1)
                        j+=1
                    lines=[sh.cell_value(k,1) for k in range(i,j)]
                    loc=list(range(i+1,j+1))
                    f=staged[ballot][key]
                    assert f['countyCode']==code and f['townOfficial']==town and f['unitId'] is None
                    assert f['scopeStatus']=='raw_scope_only_no_village_allocation'
                    assert f['originalVillageLabel']==''.join(lines)
                    assert f['sourceSheet']==sh.name and [f['sourceRow'],*f['continuationRows']]==loc
                    assert f['statistics']==stats and {v[0]:v[2] for v in f['votes']}==votes
                    raw[key]=dict(town=town,sheet=sh.name,rows=loc,lines=lines,statistics=stats,votes=votes,ballot=ballot)
                    # A blank original scope is not a village; retain it separately.
                    label=''.join(lines).strip('、')
                    if label:
                        groups[(cid,town,members(lines))].add(key)
                assert len(seen)==n_stations
                assert actual.keys()==printed.keys()
                for t,vs in printed.items():
                    assert [actual[t][i] for i in range(n+7)]==vs,(code,ballot,t)
            assert len(raw)==2*n_stations
            blob=download(RAW+head+'/sources/history-expansion/research/'+folder+'/'+name)
            assert digest(blob)==expected,name
            data=json.loads(gzip.decompress(blob))
            assert len(data)==sum(n_groups)
            cnt=Counter(); used=set(); groupkeys=set(); olddiff=[]
            for u in data:
                ballot=u['ballot']; cid=u['contestId']; t=u['townOfficial']
                assert ballot in BALLOTS and u['countyCode']==code and u['electionDate']=='2026-11-28'
                assert u['nature']=='regular' and u['office']=='council' and u['unitId'] is None
                assert u['fullyMappedStatisticsBefore'] is None
                assert u['taskId']==f'village:2026-council-{ballot}:{code}'
                assert u.get('legalMappingNotProposed') or (u['mappingNotProposed'] and u['boundaryNotProposed'])
                g=(cid,t,tuple(sorted(u['originalMembers'])))
                assert g not in groupkeys; groupkeys.add(g)
                keys=set(); sv=Counter(); ss=Counter()
                for e in u['stationEvidence']:
                    k=(cid,e['station'])
                    assert k not in used and k!=('council:10007:10','0875'),k
                    used.add(k);keys.add(k)
                    f=raw[k]
                    assert f['ballot']==ballot and f['town']==t
                    assert f['sheet']==e.get('sheet',e.get('worksheet'))
                    assert f['rows']==e.get('rows',e.get('excelRows')) and f['lines']==e['originalLabelLines']
                    assert members(f['lines'])==g[2]
                    sv.update(f['votes']);ss.update(f['statistics'])
                assert keys==groups[g],('incomplete printed scope',g)
                assert dict(ss)==u['statisticsAfter'] and dict(sv)==u['candidateVotesControlOnly']
                check_stats(dict(ss),dict(sv))
                old=u['priorPartialStatistics']
                diff={} if old is None else {k:{'old':old.get(k),'raw':ss[k]} for k in FIELDS if old.get(k)!=ss[k]}
                cnt.update(groups=1,stats=4,controls=len(sv),stations=len(keys),
                           explicitZero=int(ss['registered_voters']==0),combined=int(len(g[2])>1))
                cnt[ballot]+=1
                record={**u,'originalWorkbook':member,'workbookSha256':xhash,'researchHead':head,
                        'sourceArchiveSha256':ZIP_SHA,'oldPartialDifferences':diff,
                        'scopeStatus':'original_printed_reporting_unit_not_legal_village_mapping'}
                if diff:
                    olddiff.append(record)
                    held.append(record)
                    cnt['heldPartialDifference']+=1
                else:
                    result.append(record)
                    cnt['noPriorPartial' if old is None else 'samePriorPartial']+=1
            assert [cnt[b] for b in BALLOTS]==list(n_groups) and len(olddiff)==n_hold
            summary[code]=dict(cnt)
    assert len(result)==896 and len(held)==8
    assert sum(c['groups'] for c in summary.values())==904
    assert sum(c['stations'] for c in summary.values())==1744
    assert sum(c['stats'] for c in summary.values())==3616
    assert sum(c['controls'] for c in summary.values())==4214
    OUT.mkdir(parents=True)
    ready_hash=save('verified-original-reporting-units-candidate.json',result)
    hold_hash=save('held-old-partial-differences.json',held)
    verification={'status':'independent_official_replay_candidate_only','baselineMain':BASE,'precinctControlHead':STAGED,
                  'officialArchive':{'url':ZIP_URL,'sha256':ZIP_SHA},'countyChecks':summary,
                  'unconflictedCandidateRows':len(result),'heldRows':len(held),
                  'candidateSha256':ready_hash,'heldSha256':hold_hash,
                  'productionWrites':0,'newVillageVoteCells':0,'newLegalMappings':0,'newExactBoundaries':0,
                  'limitations':['raw printed scope only','not independent three-source evidence','no complete village shard or task closure',
                                 '44 excluded old conflict groups not resolved','formal importer, audits and release still required']}
    save('verification.json',verification)
    print(json.dumps(verification,ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
