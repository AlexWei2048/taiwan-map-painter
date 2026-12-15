"""Replay on pinned main and emit candidate, holding ambiguous geographic and ballot fields separately."""
import csv, hashlib, json, subprocess, sys, tempfile
from collections import defaultdict
from pathlib import Path
here=Path(__file__).resolve().parent
main,out=(Path(x).resolve() for x in sys.argv[1:])
assert not out.is_relative_to(main/'assets')
out.mkdir(parents=True,exist_ok=True)
def read(p):return json.loads(p.read_text())
def rows(f):
    with (here/f).open(newline='') as fp:return list(csv.DictReader(fp))
def emit(f,v):(out/f).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
src=read(here/'evidence.json')
cy,sf=src['contests']; ids=[x['id'] for x in (cy,sf)]
keys=['village:'+x for x in ids]
queue={t['id']:t for t in read(main/'reports/village-by-election-queue.json')['tasks']}
assert all(queue[k]['state']=='missing' for k in keys),'inspect potential formal adoption first'
datasets=read(main/'assets/village-elections/manifest.json')['datasets']
assert not any(d.get('year')==2006 and d.get('office') in ('legislative','township') for d in datasets),'review potential overlap first'
for e,f in zip((cy,sf),('chiayi-original.pdf','shoufeng-original.pdf')):
    p=here/f
    if e is cy or p.exists():
        assert hashlib.sha256(p.read_bytes()).hexdigest()==e['sha256']
with tempfile.TemporaryDirectory() as t:
    subprocess.run([sys.executable,str(here/'extract.py'),t,str(here/'chiayi-original.pdf')],cwd=main,check=True)
    for f in ('chiayi-precincts.csv','chiayi-village-rollup.csv','shoufeng-precincts.csv'):
        assert (Path(t)/f).read_bytes()==(here/f).read_bytes(),f
nums=src['columns']
def stats(r):return [int(r[k]) for k in nums]
def total(rs):return [sum(stats(r)[j] for r in rs) for j in range(len(nums))]
cr=rows('chiayi-precincts.csv'); sr=rows('shoufeng-precincts.csv'); vr=rows('chiayi-village-rollup.csv')
assert len(cr)==189 and len(sr)==21 and len(vr)==108
grouped=defaultdict(list)
for r in cr:grouped[r['districtSource'],r['villageSource']].append(r)
groups=[]
for r in vr:
    k=r['districtSource'],r['villageSource']
    members=grouped[k]; ss=[int(x['station']) for x in members]
    assert total(members)==stats(r) and len(ss)==int(r['stationCount'])
    to=groups
    if k==('西區','磚'):
        assert ss==[126,127,128]
        to=[]
    rec=[*k,ss,*stats(r)]
    if to is groups:groups.append(rec)
    else:held=rec
assert len(groups)==107
assert [sum(r[3+i] for r in groups+[held]) for i in range(9)]==cy['subtotals']['全市合計']
assert total(sr)==sf['summaryAsPrinted']
assert sum(int(r['ballotsPrinted']) for r in sr)==7644
assert [(int(r['station']),int(r['ballotsPrinted']),int(r['ballots'])) for r in sr if r['ballotsStatus']!='as-printed']==[(21,56,54)]
candidate={
 'schemaVersion':1,'status':'research-candidate-not-production','tasks':keys,
 'chiayi':{'id':ids[0],'evidenceId':'cy-table','candidateOrderByBallotNumber':cy['candidateOrder'],
 'precinctColumns':['station','districtSource','villageSource',*nums,'pdfPage'],
 'precincts':[[int(r['station']),r['districtSource'],r['villageSource'],*stats(r),int(r['pdfPage'])] for r in cr],
 'sourceLabelGroupColumns':['districtSource','villageSource','memberStations',*nums],
 'sourceLabelGroupsForReviewOnly':groups,'groupHeldForIllegibleLabel':held,
 'geography':'Groups are not certified village IDs or boundaries. The held group never enters geographic assignment.'},
 'shoufeng':{'id':ids[1],'evidenceId':'sf-table','rawArchived':(here/'shoufeng-original.pdf').exists(),'candidateOrderByBallotNumber':sf['candidateOrder'],
 'columns':['station','locationSource',*nums,'pdfPage'],
 'precinctsAsPrinted':[[int(r['station']),r['locationSource'],*stats(r),int(r['pdfPage'])] for r in sr if r['ballotsStatus']=='as-printed'],
 'heldStation':{'station':21,'locationAsPrinted':sr[-1]['locationSource'],'rawBallots':56,'reconciledBallots':54,
                'asPrintedValues':stats(sr[-1])[:4]+[56]+stats(sr[-1])[5:],'officialErratum':False,'pdfPage':1},
 'geography':'Location names are not village assignments.'}}
emit('shoufeng-review-only.json',candidate.pop('shoufeng'))
candidate['tasks']=keys[:1]
emit('precinct-intake.json',candidate)
emit('precinct-reconciliation.json',{'columns':nums,'chiayiPublishedSubtotals':cy['subtotals'],'shoufengPrintedTotal':sf['summaryAsPrinted'],
  'shoufengPerStationBallotsRawSum':7644,'shoufengPerStationBallotsReconciledSum':7642,'existingCoreValuesMatched':24,
  'rowsForReview':{'chiayi':189,'shoufengWithoutException':20},'held':{'chiayiSourceLabelGroups':1,'shoufengPrecincts':1}})
print('Chiayi 189 precincts, 107 source-label groups + 1 held; Shoufeng 20 + 1 held; 24 formal aggregate values matched')
