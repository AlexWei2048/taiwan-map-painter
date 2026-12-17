"""Read-only structured evidence for #761. Never count or change tickets."""
import argparse, collections, csv, gzip, hashlib, json, re, subprocess
from pathlib import Path
from urllib.request import urlopen
p=argparse.ArgumentParser(__doc__); p.add_argument('input',type=Path); p.add_argument('--fetch',action='store_true')
a=p.parse_args(); root=Path(__file__).resolve().parent
src=json.loads((root/'sources.json').read_text())
primary='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/bebabcaafeefd4b86f9ee2035fa03e76c598e9b7/sources/history-expansion/research/2026-hsinchu-city-indigenous-explicit-zero-reporting-units/'
for bl,digest in [('plains','53cd25274f9e7d04bb69b21ebd32d6d331b0d7f8c797252fcd73f93ff8557038'),('mountain','cb8c902543080fa70a0cf53da039904a02c1f3d1a1ce522e6a554b75a94c3bb0')]:
    src['826-'+bl+'.gz']=dict(url=primary+f'candidate-hsinchu-city-{bl}-reporting.json.gz',sha256=digest)
def get(n):
    a.input.mkdir(exist_ok=True)
    f=a.input/n
    if a.fetch and not f.exists():
        with urlopen(src[n]['url'],timeout=45) as r:f.write_bytes(r.read())
    data=f.read_bytes()
    assert hashlib.sha256(data).hexdigest()==src[n]['sha256'],n
    return data
pdf=get('notice')
assert re.search(rb'Pages:\s+12\b',subprocess.check_output(['pdfinfo','-'],input=pdf))
with (root/'notice-rows.tsv').open() as f:
    rows=list(csv.DictReader(f,delimiter='\t'))
assert len(rows)==len({r['village'] for r in rows})==122
def st(x):return str(x).zfill(4)
transfers=[]
for side,bl,tag,d in [('plain','plains','平地',6),('mountain','mountain','山地',7)]:
    source=json.loads(get(side))
    lookup={(st(b['tboxNo']),l['liName']):b['ScopeLiName'] for dep in source['depts'] for l in dep['lis'] for b in l['tboxs']}
    for line,r in enumerate(rows,2):
        v=r['village']; origin=st(r['original_station']); before=lookup[(origin,v)]
        if f'不含{tag}原住民議員' not in before:continue
        assert r['instruction_destination']
        dest=st(r['instruction_destination']); after=lookup[(dest,v)]
        assert f'{tag}原住民議員異動至本所' in after
        transfers.append(dict(ballot=bl,contestId=f'council:10018:{d:02}',village=v,origin=origin,destination=dest,
                              physicalPdfPage=int(r['page']),transcriptionLine=line,onlineSourceKey=side,excludes=before,includes=after,
                              evidenceType='official_scope_crosscheck_existing_761_transfer_no_data_patch'))
assert collections.Counter(t['ballot'] for t in transfers)=={'plains':6,'mountain':4}
prior=json.loads(get('prior_review'))
assert {tuple(t[k] for k in ('ballot','village','origin','destination')) for t in transfers}=={tuple(t[k] for k in ('electorate','village','oldStation','countingStation')) for t in prior['transfers']}
joints=[]; sums=collections.Counter()
for n,r in enumerate(json.loads(gzip.decompress(get('prior_returns'))),1):
    stat=r['statistics']; assert stat['valid_votes']+stat['invalid_votes']==stat['ballots_cast']<=stat['registered_voters']
    sums[r['electorate']]+=stat['valid_votes']
    if len(r['villageMembers'])>1:
        joints.append(dict(ballot=r['electorate'],contestId=r['contestId'],station=r['station'],
                           members=r['villageMembers'],statistics=stat,priorRecordIndex1=n,
                           disposition='retain_unsplit_existing_761_scope'))
assert sums=={'plains':840,'mountain':1002} and len(joints)==8 and sum(r['statistics']['valid_votes'] for r in joints)==47
scope={(t['ballot'],t[k]) for t in transfers for k in ('origin','destination')}|{(x['ballot'],x['station']) for x in joints}
same=[]; different=[]
for bl in ('plains','mountain'):
    candidates=json.loads(gzip.decompress(get('826-'+bl+'.gz')))['units']
    for x in candidates:
        for v in x['stationEvidence']:
            station=v['station']
            if (bl,station) in scope:same.append(dict(ballot=bl,station=station,reportingKey=x['reportingKey']))
            if any(other!=bl and station==n for other,n in scope):different.append(dict(ballot=bl,station=station,reportingKey=x['reportingKey']))
assert not same
print(json.dumps(dict(kind='evidence_only_existing_mapping_no_import',electionDate='2026-11-28',countyCode='10018',
 sources=src,verifiedPaperRows=len(rows),verifiedPaperPages=[3,4,5,6,7,8,9,10,11],
 transfers=transfers,retainedJointGroups=joints,priorCandidateControlValid=sums,
 prerequisite='#761 scope evidence; no replacements proposed',
 comparison826=dict(sameBallotOverlap=same,crossBallotSameNumber=different,disposition='do_not_copy_between_ballots'),
 mainReviewed='0d95edd83047a4998d5fd401f8c6cf4339037c4e',
 limitations=['不另发布含地址的扫描件；按固定 URL 和 SHA-256 取得原件。','官方纸本和线上属同一选务系统；政大及TaiwanVotes不用于辖区裁定。','不认证历史边界，不增加票数或统计、不拆跨里合报。']),ensure_ascii=False,indent=2,sort_keys=True))
