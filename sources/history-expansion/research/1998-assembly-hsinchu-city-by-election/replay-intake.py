#!/usr/bin/env python3
"""Read-only proof candidate generator; run with six pinned PDFs and base.json/live.json in workspace."""
import hashlib,json,re,sys,subprocess
from pathlib import Path
d=Path(sys.argv[1])
def sha(f):return hashlib.sha256((d/f).read_bytes()).hexdigest()
def read(f):return json.loads((d/f).read_bytes())
def pdf(f,p,q):
 return re.sub(r'\s+','',subprocess.check_output(['pdftotext','-layout','-f',str(p),'-l',str(q),str(d/f),'-'],text=True))
def save(f,j):(d/f).write_text(json.dumps(j,ensure_ascii=False,indent=2)+"\n")
assert sha('base.json')==sha('live.json')
a=read('base.json')['records']
def row(date,c):return next(r for r in a if (r['date'],r['county'])==(date,c))
h=row('1998-04-25','新竹市'); t=row('1993-10-02','臺中縣')
assert sha('n242.pdf')==h['officialReturnEvidence']['source']['sha256']
assert sha('n241.pdf')=='46681c987e448ec9f0dd2abc010793ce92f8fb47163c2b4d3a6b29f3c83c57a0'
assert sha('notice.pdf')==t['winnerNotice']['sha256']
assert sha('reg.pdf')==t['registrationNotice']['sha256']
assert sha('scope.pdf')==t['townsEvidence']['sha256']
assert sha('nchrono.pdf')=='fcc68b05c414ec379e6b49debeefe487faa97fab38541d10f81a5d495a47671e'
first=pdf('n242.pdf',1,1)
for phrase in ['選舉人數：二三四、五八九人','投票人數：三五、二四Ｏ人','候選人數：二人','當選人數：二人','一一、七三Ｏ票','李榮勝：二二、三六三票','魏秀珍：一二、一六二票']:
 assert phrase in first,phrase
decision=pdf('n242.pdf',4,5)
assert '依法應由李榮勝、魏秀珍二人當選' in decision
assert '於本（87）年5月2日由本會公告當選人名單' in decision
assert '本次補選應選名額二人' in decision
assert [r['name'] for r in h['candidates']]==['李榮勝','魏秀珍']
assert [r['votes'] for r in h['candidates']]==[22363,12162] and all(r['elected'] for r in h['candidates'])
assert h['seats']==2
assert h['statistics']==dict(registered_voters=234589,ballots_cast=35240,valid_votes=22363+12162,invalid_votes=35240-22363-12162)
assert h['officialReturnEvidence']['status']=='research-primary-transcription-crosschecked; independent-original-review-pending'
assert h['officialReturnEvidence']['researchPR']==502
assert h['candidates'][0]['gender'] is None
assert [r['name'] for r in t['candidates']]==['蘇秀姃','周家齊']
assert [r['votes'] for r in t['candidates']]==[36278,34566] and [r['gender'] for r in t['candidates']]==['女','男']
assert t['rosterComplete'] is False and t['townVotes'] is None
assert all(v is None for v in t['statistics'].values())
assert set(t['towns'])=={'沙鹿鎮','龍井鄉','大肚鄉','烏日鄉','梧棲鎮','清水鎮'}
assert t['registrationNotice']['opens']=='1993-09-02' and t['registrationNotice']['closes']=='1993-09-06'
source='sources/history-expansion/national-assembly-by-elections-staging.json'
common={'status':'research-preview-not-production','targetRecordStore':source,'formalAndActualPagesBytesSha256':sha('base.json'),'newVoteCells':0}
save('hsinchu-independent-source-review.json',{**common,
 'selector':{'date':h['date'],'county':h['county'],'district':h['district']},
 'proposal':{'field':'officialReturnEvidence.status','expected':h['officialReturnEvidence']['status'],'value':'independent-official-minutes-original-and-facts-replayed'},
 'sameSourceAsPR502':True,'source':{**h['officialReturnEvidence']['source'],'verifiedPageImages':[1,4]},
 'direct':{'registered_voters':234589,'ballots_cast':35240,'turnout_percent':15.02,'seats':2,'candidateCount':2,'electedCount':2,'candidateVotes':[22363,12162],'minimumVotesToWin':11730},
 'derived':{'valid_votes':34525,'invalid_votes':715},
 'approvedNoticeDraftDateNotIssuedDocument':'1998-05-02',
 'protected':['do not rewrite votes or result values','keep top-level verification and missing fields separate','no inference of original ballot numbers, party recommendation, gender, incumbency or town data']})
save('taichung-1993-archive-replay.json',{**common,'selector':{'date':t['date'],'county':t['county'],'district':t['district']},
 'verifiedNoticeSha256':sha('notice.pdf'),'verifiedRegistrationNoticeSha256':sha('reg.pdf'),'verifiedSameTermScopeSha256':sha('scope.pdf'),'verifiedChronologySha256':sha('nchrono.pdf'),
 'samePublishedWinners':2,'textualScopeTownCount':6,'doNotPromote':['incomplete original vote table','not known actual precinct allocations','no ballot numbers or turnout inferred']})
