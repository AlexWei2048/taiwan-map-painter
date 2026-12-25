"""Validate the archived original, then build a Taipei #335 candidate and receipt in an external directory."""
import argparse,csv,hashlib,json,re,subprocess
from collections import Counter
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('main',type=Path,help='checkout of current main')
p.add_argument('out',type=Path,help='scratch directory outside production assets')
a=p.parse_args()
here=Path(__file__).resolve().parent
main=a.main.resolve()
out=a.out.resolve()
assert not out.is_relative_to(main/'assets')
out.mkdir(parents=True,exist_ok=True)
def read(f):return json.loads(f.read_text())
def emit(f,o):(out/f).write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def csvrows(f):
    with f.open(newline='') as fp:return list(csv.DictReader(fp))
cid='by:legislative:2023-01-08:台北市:3'
task='village:'+cid
pdf=here/'taipei-form8-original.pdf'
source=read(here/'evidence.json')['sources']['taipei_villages']
assert hashlib.sha256(pdf.read_bytes()).hexdigest()==source['sha256']
contest,=[x for x in read(main/'assets/history-by-elections.json')['contests'] if x['id']==cid]
assert (contest['date'],contest['nature'],contest['districtNumber'])==('2023-01-08','by-election',3)
taskrow,=[x for x in read(main/'reports/village-by-election-queue.json')['tasks'] if x['id']==task]
assert taskrow['state']=='missing','stop on production adoption or scope/state change'
assert all(cid not in str(x) and not (x.get('year')==2023 and x.get('office')=='legislative') for x in read(main/'assets/village-elections/manifest.json')['datasets']),'review overlapping production dataset'
old=read(main/'sources/history-by-election-taipei-2023-01-08-xls-audit.json')
cols=old['columns']
assert cols==['votes1','votes2','votes3','valid','invalid','ballots','issuedNotCast','issued','unused','electorate']
original=[]; totals={}; town=None
pattern=re.compile(r'^\s*(\S+)\s+((?:[\d,]+\s+){10})([\d.]+)%\s*$')
towns=('中山區','松山區')
for page_no,page in enumerate(subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f'),1):
    for line in page.splitlines():
        m=pattern.fullmatch(line)
        if not m:continue
        label,nums,pct=m.groups(); v=list(map(int,nums.replace(',','').split()))
        assert len(v)==10 and min(v)>=0 and sum(v[:3])==v[3] and v[3]+v[4]==v[5]
        assert v[5]+v[6]==v[7] and v[7]+v[8]==v[9]
        assert (Decimal(v[5])*100/v[9]).quantize(Decimal('.01'),ROUND_HALF_UP)==Decimal(pct)
        if label in ('總計',*towns):
            assert label not in totals
            totals[label]=v
            town=label
        else:
            assert label.endswith('里') and town in towns
            original.append([cid,town,label,*v,pct,page_no])
csvcols=['contestId','townSource','villageSource',*cols,'turnoutPctSource','pdfPage']
archived=csvrows(here/'taipei-village-results.csv')
assert [[str(x) for x in r] for r in original]==[[r[k] for k in csvcols] for r in archived]
keys={(r[1],r[2]) for r in original}
assert len(keys)==len(original)==62
assert dict(Counter(r[1] for r in original))==dict(zip(towns,[42,20]))
assert totals=={r['name']:r['values'] for r in old['districtRows']}
scope=csvrows(here/'taipei-station-scope.csv')
assert [r['station'] for r in scope]==[f'{i:03}' for i in range(1,234)] and all(r['contestId']==cid for r in scope)
assert {(r['townSource'],r['villageSource']) for r in scope}==keys
assert dict(Counter(r['townSource'] for r in scope))==dict(zip(towns,[149,84]))
for t in towns:
    assert [sum(r[3+i] for r in original if r[1]==t) for i in range(10)]==totals[t]
assert [sum(totals[t][i] for t in towns) for i in range(10)]==totals['總計']
for k,r in [('總計',contest),*((t['name'],t) for t in contest['town_results'])]:
    c=sorted(r['candidates'],key=lambda c:c['number'])
    assert [x['number'] for x in c]==[1,2,3] and [x['votes'] for x in c]==totals[k][:3]
    assert all(r['turnout'][f]==totals[k][cols.index(f)] for f in ('valid','invalid','ballots','electorate','issuedNotCast'))
units=[]
for _,t,v,*xs in original:
    d=dict(zip(cols,xs[:10]))
    units.append({'townNameAsPrinted':t,'villageNameAsPrinted':v,'villageOfficialCode':None,'unitType':'single_village',
                  'votesByBallotNumber':{str(i):d[f'votes{i}'] for i in (1,2,3)},'turnout':{k:d[k] for k in ('electorate','ballots','valid','invalid')},
                  'ballotAccounting':{k:d[k] for k in ('issuedNotCast','issued','unused')},'turnoutPctAsPrinted':xs[10],
                  'evidenceId':'tp-form8','pdfPage':xs[11]})
emit('taipei-village-intake.json',{'schemaVersion':1,'taskId':task,'contestId':cid,'date':contest['date'],'ballot':'regional',
     'status':'research_candidate_not_for_direct_production_import','candidateOrder':old['candidateOrder'],
     'coverage':{'units':62,'towns':dict(zip(towns,[42,20])),'stationVoteRows':0,'historicalBoundaryVerified':False},'units':units})
emit('taipei-village-reconciliation.json',{'contestId':cid,'columns':cols,'totals':totals,'existingValuesMatched':24,
     'officialXlsSummaryValuesMatched':30,'singleVillageRows':62,'voteCells':186,'turnoutCells':248,
     'stationAssignmentsCheckedAgainstOriginalScopeCsv':233,'stationVotes':0})
print('62 villages, 186 vote cells, 248 turnout cells, 24 production aggregate values, 30 XLS values')
