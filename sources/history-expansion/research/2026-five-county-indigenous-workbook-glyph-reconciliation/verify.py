"""Match private-use workbook labels only within the same CEC county and township."""
import csv,gzip,hashlib,io,json,re,sys,tarfile,subprocess
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
sources=json.loads((root/'sources.json').read_text())
def get(f):
    p=indir/f
    if p.exists(): a=p.read_bytes()
    else:
        with urlopen(sources[f]['url'],timeout=50) as r:a=r.read()
    assert hashlib.sha256(a).hexdigest()==sources[f]['sha256'],f
    return a
manifest=json.loads(get('cec-sources.json'))
archive=tarfile.open(fileobj=io.BytesIO(get('cec-directory.tgz')),mode='r:gz')
pua=re.compile(r'[\ue000-\uf8ff]')
def decoded(s):return re.sub(r'@([0-9A-Fa-f]+)@',lambda m:chr(int(m.group(1),16)),s)
ordinary={t['tboxNo']:l['liName'] for d in json.loads(get('67000-ordinary.json'))['depts'] for l in d['lis'] for t in l['tboxs']}
roster=get('tainan-roster.pdf')
normalized_tainan={('安南區','公\ue006里'):('0748','公@FB56F@里','公塭里',77),('安南區','\ue006南里'):('0676','@FB56F@南里','塭南里',70),('西港區','\ue012林里'):('0359','@2F8EB@林里','檨林里',36)}
for station,legacy,label,physical in normalized_tainan.values():
    assert ordinary[station]==legacy
    page=subprocess.check_output(['pdftotext','-f',str(physical),'-l',str(physical),'-layout','-','-'],input=roster).decode()
    assert station+'投開票所' in page
ballots={827:'66000',828:'67000',829:'64000',831:'63000',832:'10007'}
held=[]
def rows(k): return list(csv.DictReader(io.StringIO(get(k).decode('utf-8-sig'))))
def normalize_name(n):
    return n.replace('売','売').replace('檨','檨')  # explicit legacy encoding variation only, not universal NFKC
def match_original(v,choices):
    safe=re.escape(v)
    pattern=pua.sub('.',safe)
    return sorted({w for w in choices if re.fullmatch(pattern,w)})
for pr,county in ballots.items():
    member='cec/'+county+'.json'
    raw=archive.extractfile(member).read()
    assert hashlib.sha256(raw).hexdigest()==manifest[member]['sha256']
    jurisdiction={area['deptName']:area['lis'] for area in json.loads(raw)['depts']}
    data=json.loads(gzip.decompress(get(f'{pr}-scope-and-reporting-differences.json.gz')))
    metrics=json.loads(get(f'{pr}-metrics-and-sources.json'))
    tables={k:rows(f'{pr}-{k}.csv') for k in ('plain','mountain')}
    ref={827:796,828:798,829:803,831:786,832:783}[pr]
    pbytes=get(f'{ref}-prior.gz')
    assert hashlib.sha256(pbytes).hexdigest()==metrics['referenceSHA256'][f'ref/{ref}-original-village-units.json.gz']
    prior=json.loads(gzip.decompress(pbytes))
    prior_by_unit={(x['contestId'],x['town'],frozenset(map(normalize_name,x['memberVillages']))):x for x in prior}
    submitted={(x['contestId'],x['town'],frozenset(map(normalize_name,x['originalMembers']))) for x in json.loads(gzip.decompress(get(f'{pr}-already-submitted.gz')))}
    for item in data['held']:
        raw_names=item['originalMembers']
        if not any(pua.search(n) for n in raw_names):
            continue
        town=item['town']; contest=item['contestId']; district=int(contest.split(':')[-1])
        cec_records=jurisdiction[town]
        cec_names=[decoded(v['liName']) for v in cec_records]
        variants={n:match_original(n,cec_names) for n in raw_names if pua.search(n)}
        v0={n:v[0] for n,v in variants.items() if len(v)==1}
        original_aliases=[]
        for n in variants:
            if pr==828 and (town,n) in normalized_tainan:
                station,legacy,label,physical=normalized_tainan[town,n]
                assert decoded(legacy) in variants[n]
                assert station in {x['station'] for x in item['originalWorksheetSources']} or item['statistics']['valid_votes']==0
                v0[n]=label
                original_aliases.append(dict(rawScopeCode=legacy,officialRosterPDFPage=physical,verificationStation=station,verifiedName=label))
        canonical=[v0.get(n,n) for n in raw_names]
        election='plain' if district=={827:15,828:12,829:12,831:7,832:9}[pr] else 'mountain'
        assert len(v0)==len(variants),(pr,town,variants)
        assert len(set(canonical))==len(canonical)
        ballot_map=metrics['ballotSheets'][f'第{district}選舉區']['candidates']
        expected={str(n):item['candidateVotes'][meta['candidateId']] for n,meta in ballot_map.items()}
        local=[]
        for i,r in enumerate(tables[election],2):
            labels=re.split(r'[、，,]',r['村里'])
            if r['鄉鎮市區']==town and set(map(normalize_name,labels))==set(map(normalize_name,canonical)) and re.search(r'第0*'+str(district)+r'選舉區',r['選區']):
                local.append((i,r))
        votes={r['號次']:int(r['得票數']) for _,r in local}
        exact=bool(local) and votes==expected and len(local)==len(expected)
        prev=prior_by_unit.get((contest,town,frozenset(map(normalize_name,canonical)))) or {}
        full=prev.get('fullyMappedStatistics')
        old=full or prev.get('mappedPrecinctStatistics')
        if not local:status='normalized_label_only'
        elif not exact:status='candidate_conflict_hold'
        elif (contest,town,frozenset(map(normalize_name,canonical))) in submitted:status='already_in_adjacent_pr_no_new_value'
        elif full==item['statistics']:status='prior_full_stats_match_no_new_value'
        elif full:status='prior_full_stats_conflict_hold'
        elif old:status='candidate_reconciled_partial_replacement_review'
        else:status='candidate_reconciled_original_unit_review'
        stat=item['statistics']; assert sum(expected.values())==stat['valid_votes'] and stat['valid_votes']+stat['invalid_votes']==stat['ballots_cast']<=stat['registered_voters']
        held.append(dict(pr=pr,contestId=contest,town=town,prior_status=item['status'],rawLabels=raw_names,normalizedLabels=canonical,
            cecDirectory=[x for x in cec_records if decoded(x['liName']) in v0.values() or x['liName'] in {a['rawScopeCode'] for a in original_aliases}],officialAliasEvidence=original_aliases,worksheetSources=item['originalWorksheetSources'],
            officialVotesByBallot=expected,taiwanVotesByBallot=votes,taiwanVotesCSVRows=[i for i,_ in local],statistics=stat,previousStatistics=old,previousMappingStatus=prev.get('mappingStatus'),previousMapReferenceIds=prev.get('referenceMapIds'),status=status,
            legalBoundaryOrElectorateVerified=False))
res=dict(rows=held,byStatus=dict(Counter(x['status'] for x in held)))
rfile=root/'reconciliation.ndjson'
render=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in held)
if '--generate' in sys.argv: rfile.write_text(render)
else:assert rfile.read_text()==render
print(res['byStatus'])
for p in ballots:
 data=[x for x in held if x['pr']==p]
 print(p,len(data),Counter(x['status'] for x in data),sum(x['statistics']['valid_votes'] for x in data if x['status']=='candidate_reconciled_original_unit_review'))
