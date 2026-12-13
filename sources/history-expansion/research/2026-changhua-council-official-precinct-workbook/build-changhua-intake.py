"""From the verified #821 彰化 workbook extraction to candidate-only CSVs."""
import argparse, ast, csv, gzip, hashlib, json, io, tarfile
from collections import Counter, defaultdict
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
for n in ('inputs','main','output'): p.add_argument(n,type=Path)
a=p.parse_args()
a.output.mkdir(exist_ok=True)
def read(f): return json.loads(gzip.decompress(f.read_bytes()) if f.suffix=='.gz' else f.read_bytes())
def digest(f): return hashlib.sha256(f.read_bytes()).hexdigest()
paths=[a.inputs/'old-general.gz',a.inputs/'old-special.gz',a.inputs/'reader.py', a.inputs/'current-audit.json',
       a.main/'assets/history-2026.json',a.main/'assets/village-elections/2026-council-regional/10007.json']
oldgen,oldspec,_,audit,history,shard=[read(f) if f.suffix!='.py' else None for f in paths]
assert not [r for r in audit['batches'] if r['office']=='council' and r['code']=='10007']
hist={r['candidateId']:r for r in history['rows'] if r['level']=='district' and r['candidateId'].startswith('council:10007:')}
assert len(hist)==86
master={}
for u in shard['units']:
    for sid in u['stationIds']:
        assert sid not in master
        master[sid]=u
assert len(master)==1087 and len(shard['units'])==591
source=a.inputs/'out-council'
files=sorted(source.glob('10007-??-precinct.json.gz'))
rec=read(source/'10007-reconciliation.json')
assert len(files)==10 and rec['memberSha256']=='3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'
old={}
for r in oldgen+oldspec:
    k=r['contestId'],r['station']
    assert k not in old
    old[k]=r
count=Counter()
four=('registered_voters','ballots_cast','valid_votes','invalid_votes')
stats,votes,special_scopes=[],[],[]
agg_v=defaultdict(Counter);agg_s=defaultdict(Counter);candidate_sums=Counter()
seen=set()
for file in files:
    for r in read(file):
        cid,sid,ballot=r['contestId'],r['station'],r['electorate']
        k=(cid,sid)
        assert k not in seen
        seen.add(k)
        o=old[k]
        assert r['townOriginal']==o['town']
        s={f:r['statistics'][f] for f in four}
        assert s==o['statistics']
        count[ballot+'_stations']+=1
        cols=rec['ballotSheets'][r['originalSheet']]['candidates']
        values=r['candidateVotes']
        assert set(values)=={q['candidateId'] for q in cols.values()}
        assert sum(values.values())==s['valid_votes'] and s['valid_votes']+s['invalid_votes']==s['ballots_cast']<=s['registered_voters']
        base=dict(county_code='10007',election_date='2026-11-28',office='council',ballot=ballot,
                  district_id=cid,station=sid,town_name=r['townOriginal'])
        label=json.dumps(r['villageOriginalLines'],ensure_ascii=False,separators=(',',':'))
        lines=json.dumps(r['originalExcelRows'],separators=(',',':'))
        statbase=dict(base,**s,unit_id='',scope_status='station_only_existing_evidence',original_village_lines_json=label,
                      source_sheet=r['originalSheet'],source_rows_json=lines)
        if ballot=='regional':
            u=master[sid]
            assert u['contestId']==cid and u['townOfficial']==o['town'] and u['nameOfficial']==o['village']
            assert o['townCecId']==u['cecTownId'] and o['villageCecId']==u['cecVillageId']
            agg_v[u['id']].update(values);agg_s[u['id']].update(s)
            statbase.update(unit_id=u['id'],scope_status='existing_official_mapping')
        else:
            special_scopes.append(dict(contestId=cid,station=sid,status=o['scopeStatus'],
                priorOriginalLabel=o.get('originalUnitLabel'), evidenceOnlyScopeVillages=o.get('evidenceOnlyScopeVillages'),
                originalExcelLines=r['villageOriginalLines'],sourceSheet=r['originalSheet'],sourceRows=r['originalExcelRows']))
        stats.append(statbase)
        for n,q in sorted(cols.items(),key=lambda item:int(item[0])):
            ref=q['candidateId']
            assert hist[ref]['electorate']==ballot and str(hist[ref]['number'])==n
            col=chr(ord('C')+int(n))
            votes.append(dict(base,ballot_number=n,candidate_id=ref,votes=values[ref],
                              original_village_lines_json=label,source_sheet=r['originalSheet'],
                              source_excel_row=r['originalExcelRows'][0],source_excel_column=col,source_rows_json=lines))
            count[ballot+'_votes']+=1
        candidate_sums.update(values)
assert seen==set(old) and len(seen)==3261 and len(votes)==22228
assert dict(candidate_sums)=={i:r['votes'] for i,r in hist.items()}
assert set(agg_v)=={u['id'] for u in shard['units']}
for u in shard['units']:
    assert dict(agg_v[u['id']])==dict(u['votes']) and dict(agg_s[u['id']])==u['statistics'],u['id']
def csvbytes(rows):
    buf=io.StringIO(newline=''); w=csv.DictWriter(buf,fieldnames=list(rows[0]),lineterminator='\n')
    w.writeheader(); w.writerows(rows)
    return buf.getvalue().encode()
archives={}
for ballot in ('regional','plains','mountain'):
    fs={'station-candidate-votes.csv':csvbytes([r for r in votes if r['ballot']==ballot]),
        'station-voting-statistics.csv':csvbytes([r for r in stats if r['ballot']==ballot])}
    if ballot!='regional':
        fs['held-scope-evidence.json']=json.dumps([r for r in special_scopes if (r['contestId'].endswith(':09'))==(ballot=='plains')],ensure_ascii=False,separators=(',',':')).encode()
    dst=a.output/f'changhua-{ballot}-intake.tar.gz'
    with dst.open('wb') as raw,gzip.GzipFile(filename='',fileobj=raw,mode='wb',mtime=0) as gz,tarfile.open(fileobj=gz,mode='w') as tar:
        for name,data in sorted(fs.items()):
            i=tarfile.TarInfo(name);i.size=len(data);i.mtime=0
            tar.addfile(i,io.BytesIO(data))
    archives[dst.name]=digest(dst)
def records(_num,name):
    blob=a.output/'changhua-regional-intake.tar.gz'
    with tarfile.open(blob) as t:
        return list(csv.DictReader(io.TextIOWrapper(t.extractfile(name.removesuffix('.gz')), encoding='utf-8')))
tree=ast.parse(paths[2].read_text()); fn=next(x for x in tree.body if isinstance(x,ast.FunctionDef) and x.name=='web_rows')
env=dict(records=records,defaultdict=defaultdict,DATE='2026-11-28')
exec(compile(ast.Module(body=[fn], type_ignores=[]),'<pinned-main-web_rows>','exec'),env)
reader=list(env['web_rows'](821,781,'10007','council'))
assert len(reader)==1087 and sum(len(r[-2]) for r in reader)==count['regional_votes']
result={'main':'85cd1448b198c6e72cd2ccea4ca6fb607c28b547',
        'sourcePRs':{'workbookResearch':821,'regionalStationStats':781,'specialStationStats':783},
        'sourceWorkbook':{k:rec[k] for k in ('workbook','zipSha256','member','memberSha256')},
        'sourceDependenciesSha256':{f.name:digest(f) for f in paths+files+[source/'10007-reconciliation.json']},
        'candidateArchivesSha256':archives,'counts':dict(count),'reconciledTownSubtotals':78,
        'mappedExistingRegionalVillageKeys':591,'priorStationRowsChecked':len(old),
        'formalCandidateIdsReconciled':len(hist),'continuationLinesPreserved':180,
        'policy':'Review-only. Special station scopes are unmodified evidence only; no unit ID allocation; no new statistics or precise boundary claim.'}
(a.output/'changhua-intake-manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(json.dumps(dict(count),sort_keys=True))
