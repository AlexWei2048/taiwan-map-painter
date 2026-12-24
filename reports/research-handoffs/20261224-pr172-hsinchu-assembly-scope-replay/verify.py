#!/usr/bin/env python3
"""Read-only PR #172 independent Hsinchu case replay.

Run in directory containing n240.pdf, n241.pdf, n242.pdf, chrono.pdf,
constitution.html, cts.html, main.json, pages.json, coverage.js, coverage-live.js, audit.json.
Use exact official URLs and fixed Main/Pages assets from review.json.
This does not resolve final notice, recommendation, geometry or other cases.
"""
import hashlib, json, re, subprocess, sys
from pathlib import Path
from html.parser import HTMLParser
d=Path(sys.argv[1])
def sha(n): return hashlib.sha256((d/n).read_bytes()).hexdigest()
def blob(n):
    b=(d/n).read_bytes()
    return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def pdf(n,p,q):
    return re.sub(r'\s+','',subprocess.check_output(['pdftotext','-layout','-f',str(p),'-l',str(q),str(d/n),'-'],text=True))
class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts=[]
    def handle_data(self,data): self.parts.append(data)
for n,v in {
    'n240.pdf':'6d1abd2f4f422c2419aec892609135b62bd5996d55e168c162c665b1f190f6eb',
    'n241.pdf':'46681c987e448ec9f0dd2abc010793ce92f8fb47163c2b4d3a6b29f3c83c57a0',
    'n242.pdf':'00ff92dab2811c3cf556e8995a1ffaa18dce053e7e794c31a7381b7db51a9109',
    'chrono.pdf':'fcc68b05c414ec379e6b49debeefe487faa97fab38541d10f81a5d495a47671e',
}.items(): assert sha(n)==v,n
assert '新竹市國民大會代表應選名額四名' in pdf('n240.pdf',4,4)
assert '87年4月25日' in pdf('n240.pdf',4,6)
assert '符合規定者二人：魏秀珍、李榮勝' in pdf('n241.pdf',3,3)
assert '決議：通過，函知台灣省及新竹市選舉委員會辦理候選人姓名號次抽籤' in pdf('n241.pdf',4,4)
assert '87.04.25第3屆國民大會代表新竹市選舉區補選投票' in pdf('chrono.pdf',10,10)
first=pdf('n242.pdf',1,1)
for phrase in ['選舉人數：二三四、五八九人','投票人數：三五、二四Ｏ人','投票率：一五‧Ｏ二％','候選人數：二人','當選人數：二人','一一、七三Ｏ票','李榮勝：二二、三六三票','魏秀珍：一二、一六二票']:
    assert phrase in first,phrase
dec=pdf('n242.pdf',4,5)
assert '依法應由李榮勝、魏秀珍二人當選' in dec
assert '於本（87）年5月2日由本會公告當選人名單' in dec
assert '本次補選應選名額二人' in dec
p=Text();p.feed((d/'constitution.html').read_text())
s=re.sub(r'\s+','',''.join(p.parts))
assert '前項第一款每直轄市、縣市選出之名額，在五人以上十人以下者，應有婦女當選名額一人' in s
media=Text();media.feed((d/'cts.html').read_text());ms=re.sub(r'\s+','',''.join(media.parts))
assert '1998-04-2521:53:00' in ms
assert '國民黨籍的李榮勝、獲得22363票，民進黨籍的魏秀珍獲得12162票，兩人都超過門檻、順利當選' in ms

assert (d/'main.json').read_bytes()==(d/'pages.json').read_bytes()
assert (d/'coverage.js').read_bytes()==(d/'coverage-live.js').read_bytes()
a=json.loads((d/'main.json').read_text())
assert a['status']=='source-staging-not-public'
[r]=[i for i in a['records'] if i['date']=='1998-04-25' and i['county']=='新竹市']
assert r['seats']==2
assert [(i['name'],i['votes'],i['elected']) for i in r['candidates']]==[('李榮勝',22363,True),('魏秀珍',12162,True)]
assert r['statistics']=={'registered_voters':234589,'ballots_cast':35240,'valid_votes':22363+12162,'invalid_votes':35240-22363-12162}
e=r['officialReturnEvidence']
assert e['status']=='primary-original-independent-replay-verified'
assert e['source']['sha256']==sha('n242.pdf') and e['researchPR']==502
assert e['directStatistics']=={'registered_voters':234589,'ballots_cast':35240,'turnout_percent_printed':15.02}
assert e['calculatedStatistics']['valid_votes']['value']==34525
assert e['calculatedStatistics']['invalid_votes']['value']==715
assert e['minimumVotesToWin']==11730 and e['candidateCount']==e['winnerCount']==2
assert set(e['remaining'])=={'ballot_number','party','gender','incumbent','townVotes'}
assert r['towns'] is None and r['townVotes'] is None
assert all(i['incumbent'] is None for i in r['candidates']) and r['candidates'][0]['gender'] is None
w=r['womenReservedSeatsEvidence']
assert r['women_reserved_seats']==w['value']==0
assert w['researchPR']==172 and w['fixedHead']=='508052526edcb096be1272ab71a5ecbe79654d5b'
assert w['ordinaryCountySeats']==4 and w['vacancySeats']==2 and w['minimumThreshold']==5
assert w['officialSeatSha256']==sha('n240.pdf') and w['officialResultSha256']==sha('n242.pdf')
audit=json.loads((d/'audit.json').read_text())
assert any(t['date']=='1998-04-25' and t['county']=='新竹市' and t['name']=='李榮勝' for t in audit['openTasks'])
assert 'excluded from public audit denominators' in audit['scope']
# Execute the actual public read-only runtime to confirm the archived result
# is visible but stays incomplete/geometry pending.
js="""
const fs=require('fs'), a=require('node:assert/strict');
const m=require('./coverage-live.js').assemblyByElectionCoverage(JSON.parse(fs.readFileSync('pages.json','utf8')));
const [r]=m.records.filter(x=>x.date==='1998-04-25'&&x.county==='新竹市');
a.equal(r.tickets,'verified');a.equal(r.archiveOnly,true);
a.equal(r.town,'pending');a.equal(r.sourceReview,'pending');
a.deepEqual(r.candidates.map(x=>[x.name,x.votes,x.elected]),[['李榮勝',22363,true],['魏秀珍',12162,true]]);
const [y]=m.results.filter(x=>x.all.byRecords.some(r=>r.date==='1998-04-25'));
const entry=y.counties.find(x=>x.county==='新竹市');
a.equal(entry.status,'partial');
a.equal(entry.metrics.find(x=>x.label==='官方得票及当选已核场次').complete,1);
a.equal(entry.metrics.find(x=>x.label==='分乡镇候选人票表').complete,0);
a.equal(entry.metrics.find(x=>x.label==='选举时现任').complete,0);
console.log(JSON.stringify({tickets:r.tickets,archiveOnly:r.archiveOnly,town:r.town,sourceReview:r.sourceReview,status:entry.status,officialResultMetric:1,townMetric:0,incumbentMetric:0,knownStaleCoverageNote:entry.coverageNotes.some(n=>n.includes('1998年票表与统计为次级来源'))}));
"""
runtime=json.loads(subprocess.check_output(['node','-e',js],cwd=d,text=True))
print(json.dumps({'sourceSha256':{n:sha(n) for n in ['n240.pdf','n241.pdf','n242.pdf','chrono.pdf','constitution.html','cts.html']},'publicFiles':{'asset':{'blob':blob('main.json'),'sha256':sha('main.json')},'runtime':{'blob':blob('coverage.js'),'sha256':sha('coverage.js')}},'scope':{'date':r['date'],'candidateVotes':e['candidateResults'],'seats':2,'printedStatistics':e['directStatistics'],'derivedStatistics':e['calculatedStatistics'],'derivedWomenReservedSeats':0,'scheduledNoticeDraftDateNotIssuedDocument':'1998-05-02'},'runtime':runtime,'audit':{'blob':blob('audit.json'),'sha256':sha('audit.json'),'missingFields':e['remaining'],'openGenderTask':True,'publicAuditDenominatorExcluded':True},'newValues':0},ensure_ascii=False,indent=2))
