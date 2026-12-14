#!/usr/bin/env python3
"""Cross-check #869 against county PDF transcription #681 and published #933/#936.

Pass a directory containing the #869 five inputs (sources.json, moves.tsv,
transfer-evidence-review.json.gz, and the sources.json downloads), and the
pinned main council intake/plains/mountain JSON with their live-* counterparts.
Also pass next-{plains,mountain}.json and next-live-* from the verified #940 phase.
No vote or geography writes. Later Pages versions need the saved pinned snapshots.
"""
import collections,csv,gzip,hashlib,io,json,pathlib,sys
root=pathlib.Path(sys.argv[1])
def raw(n):return (root/n).read_bytes()
def sha(n):return hashlib.sha256(raw(n)).hexdigest()
def js(n):return json.loads(raw(n))
def rows(n,delimiter=','):
    return list(csv.DictReader(io.StringIO(raw(n).decode('utf-8-sig')),delimiter=delimiter))
pinned={
 'transfer-evidence-review.json.gz':'98b89f231799a2c28021964bf250a0d1a6b8cbdbc5534a9717bec7cd6a091bef',
 'moves.tsv':'01e6ed0d9a633cc127b65e41385b72bfa26117886eaa6a1371d8eed54eba2d70',
 '2026-council-intake.json':'a8131d3921d21f100e79babd41112da267dc0d0f403e8703bba3aa4cd68e8b91'}
for n,h in pinned.items():assert sha(n)==h,n
for n,h in js('sources.json').items(): assert sha(n)==h['sha256'],n
assert raw('2026-council-intake.json')==raw('live-2026-council-intake.json')
manifest=js('2026-council-intake.json')
source=json.loads(gzip.decompress(raw('transfer-evidence-review.json.gz')))
tsk=[a for a in source['transferAnnotations']]
assert len(tsk)==150
p={}
orig={}
assets=[]
latest=[]
for ballot in ('plains','mountain'):
    f=next(v for v in manifest['files'] if v['ballot']==ballot)
    n=pathlib.Path(f['file']).name
    assert sha(n)==f['sha256'] and raw(n)==raw('live-'+n)
    x=[r for r in js(n)['stations'] if r['countyCode']=='10013']
    nn="next-"+ballot+".json"
    assert raw(nn)==raw("next-live-"+ballot+".json") and x==[r for r in js(nn)["stations"] if r["countyCode"]=="10013"],ballot
    latest.append({"path":f["file"],"sha256":sha(nn)})
    p.update({(ballot,r['station']):r for r in x})
    y=rows(ballot+'.csv')
    orig.update({(ballot,r['station']):r for r in y})
    assert len(x)==len(y)==740
    assets.append({'path':f['file'],'sha256':f['sha256']})
move=rows('moves.tsv','\t')
accepted=set()
all_keys=set()
differing_label=[]
records=[]
for a in tsk:
    r=move[a['sourceLine']-2]
    b=a['ballot']
    assert (b,a['origin'],a['destination'],a['physicalPdfPage'],a['pdfTableRow'])==(r['ballot_code_from_parentheses'],r['source_station'],r['receiving_station'],int(r['notice_page']),r['notice_table_row'])
    keys=[(b,a[k]) for k in ('origin','destination')]
    start,end=[p[k] for k in keys]
    assert end['townOfficial']==a['town']
    assert end['statistics']['valid_votes']==int(r['station_valid_votes_not_allocated'])
    assert end['statistics']['registered_voters']==int(r['station_registered_voters_not_allocated'])
    assert start['statistics']['valid_votes']==int(r['source_station_valid_votes_not_allocated'])
    if a['evidenceTier'].startswith('supported'):
        accepted.update(keys)
    all_keys.update(keys)
    records.append([a['sourceLine'],b,a['origin'],a['destination'],a['physicalPdfPage'],a['pdfTableRow'],a['evidenceTier']])
for k in sorted(all_keys):
    a=p[k]; b=orig[k]
    assert a['contestId']==b['contest_id'] and a['townOfficial']==b['historical_town'] and b['election_date']=='2026-11-28',k
    assert a['unitId'] is None and a['scopeStatus']=='raw_scope_only_no_village_allocation',k
    assert a['statistics']=={f:int(b[f]) for f in ('valid_votes','invalid_votes','ballots_cast','registered_voters')},k
    assert {str(v[1]):str(v[2]) for v in a['votes']}==dict(s.split(':') for s in b['candidate_votes_by_ballot_number'].split(';')),k
    if a['originalVillageLabel']!=b['reported_scope']:
        differing_label.append([*k,b['reported_scope'],a['originalVillageLabel']])
assert len(all_keys)==283 and len(accepted)==135
print(json.dumps({'researchHead':'2642aa1931765d7eea532215e5abde9ecb26e478',
 'formalBase':'a84d19e52a11e3861acff7596496718d47790411',
 'latestUnchangedPublishedRows':{'main':'63acebac7b6dfcb79bda709ed4139b3824b647c7','countyRows':1480,'files':latest},
 'release':{'pr':933,'verifyLive':49264777552,'laterFileVersionFrom':936},
 'voteEvidenceReview':'only already published precinct controls; no transfer of a ballot',
 'sources':{n:sha(n) for n in [*pinned,*js('sources.json')]},
 'production':assets,'scopeLabelDisplayDifferences':differing_label,
 'reviewTiers':dict(collections.Counter(r[-1] for r in records)),
 'reviewedRecordFields':['oldResearchLine','ballot','originStation','destinationStation','noticePage','noticeTableRow','tier'],
 'reviewedRecords':records,
 'counts':{name:{'stationBallotRows':len(keys),'statisticFields':len(keys)*4,'candidateVoteCells':sum(len(p[k]['votes']) for k in keys)} for name,keys in [('allAnnotations',all_keys),('dualEndedEvidenceSubset',accepted)]},
 'publishableVotesOrMappings':0,'precinctControlRowsNotNew':True,'heldMustStayHeld':True},ensure_ascii=False,separators=(',',':')))
