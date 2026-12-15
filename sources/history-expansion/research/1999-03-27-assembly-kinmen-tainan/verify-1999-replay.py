#!/usr/bin/env python3
"""Read-only proof for 1999 by-election staging. Run with snapshot directory, see both PR handoffs."""
import csv,hashlib,json,re,subprocess,sys
from pathlib import Path
d=Path(sys.argv[1]); read=lambda p:json.loads((d/p).read_bytes())
def sha(p):return hashlib.sha256((d/p).read_bytes()).hexdigest()
def pd(p,a,b):
 return subprocess.check_output(['pdftotext','-layout','-f',str(a),'-l',str(b),str(d/p),'-'],text=True)
def tight(s):return re.sub(r'\s+','',s)
def save(f,o):(d/f).write_text(json.dumps(o,ensure_ascii=False,indent=2)+"\n")
target='national-assembly-by-elections-staging.json'
assert sha(target)==sha('live-as.json')
recs=read(target)['records']
def record(county):return next((i,x) for i,x in enumerate(recs) if x['date']=='1999-03-27' and x['county']==county)
ky,y=record('宜蘭縣')
kk,k=record('金門縣')
_,t=record('臺南市')
e=read('174/evidence.json');ye=read('173/evidence.json')
for key in ['cecVacancyDecision','cec2009CountyWinners','kinmenCountyChronicle','jinchengTownChronicle','cec2005AssemblyBulletin']:
 assert sha(key+'.pdf')==e['sources'][key]['sha256'],key
assert sha('cec257.pdf')==ye['sources']['centralApproval']['sha256']
assert sha('yilan.pdf')==ye['sources']['countyRegister']['sha256']
rules=tight((d/'gazette-6167.html').read_text())
assert '86年07月21日' in rules and '每直轄市、縣市選出之名額，在五人以上十人以下者，應有婦女當選名額一人' in rules
minutes=tight(pd('cecVacancyDecision.pdf',5,6))
assert '福建省金門縣選出之第三屆國民大會代表應選名額二名' in minutes
assert '李炷烽，分別當選為第四屆立法委員' in minutes
assert '88年2月1日就職立法委員' in minutes
approval=tight(pd('cec257.pdf',2,3))
assert '王水彰七、八五五票、李沃士六、一六二票' in approval and '該選舉區應選名額一名' in approval
assert k['seats']==1 and 'women_reserved_seats' not in k
assert 'women_reserved_seats' not in y and 'women_reserved_seats' not in t
assert k['statistics']=={'registered_voters':None,'ballots_cast':None,'valid_votes':14017,'invalid_votes':None}
assert [c['votes'] for c in k['candidates']]==[7855,6162] and [c['gender'] for c in k['candidates']]==['男','男']
assert '李沃士(男)' in tight(pd('cec2009CountyWinners.pdf',2,2))
x=next((g,n) for g in read('history-national-assembly-2005.json')['lists'] for n in g['nominees'] if n['name']=='蔣月琴')
assert x[1]['nominationRank']==42 and x[1]['gender']=='女' and '台灣團結聯盟' in list(x[0].values())
pdf=pd('yilan.pdf',1,1)
for n,r in enumerate(y['candidates'],1):
 expect=(str(n),r['name'],r['gender'],r['party'],f"{r['votes']:,}",'是' if r['elected'] else '否')
 assert any(tight(line)==''.join(expect) for line in pdf.splitlines()),expect
expected={}
pattern=r"^\s*尤松雄\s+([\d,]+)\s*\n\s*([\u3400-\u9fff]+[市鎮鄉])\s*\n\s*黃玲娜\s+([\d,]+)\s*$"
for first,town,last in re.findall(pattern,pdf,re.M):
 assert (town,'尤松雄') not in expected
 expected[(town,'尤松雄')]=int(first.replace(',',''))
 expected[(town,'黃玲娜')]=int(last.replace(',',''))
assert len(expected)==12 and expected=={(r['town'],c['name']):c['votes'] for r in y['townVotes'] for c in r['candidates']}
with (d/'173/town-candidate-votes.csv').open(encoding='utf-8') as f: assert expected=={(r['town'],r['candidate_name']):int(r['votes']) for r in csv.DictReader(f)}
assert y['officialReturnEvidence']['researchPR']==148
assert y['statistics']['valid_votes']==sum(expected.values())==39621
base={'formalAndActualPublicStagingBytesSha256':sha(target),'status':'research-review-not-production','newVoteCells':0}
save('kinmen-quotas-candidate.json',{**base,'uniqueRecordSelector':{'date':'1999-03-27','county':'金門縣','district':'金門縣選舉區'},
 'sourcePath':'sources/history-expansion/'+target,'recordIndexAtPinnedBaseline':kk,'field':'women_reserved_seats','expected':'missing-key-not-null','value':0,
 'derivation':{'countyMandatedSeats':2,'minimumSeatsForFirstReservation':5,'supplementarySeats':1,'ruleSource':'https://www.president.gov.tw/Page/294/34079','ruleSha256':sha('gazette-6167.html'),
 'divisionDecision':{'source':e['sources']['cecVacancyDecision']['url'],'pages':[5,6],'sha256':sha('cecVacancyDecision.pdf')},
 'supplementaryResultDecision':{'source':ye['sources']['centralApproval']['url'],'page':3,'sha256':sha('cec257.pdf')}},
 'protected':['candidate and vote data','Yilan and Tainan county-wide quotas','14017 stays existing arithmetic, not a new official return','does not imply a wider public data rollout']})
save('yilan-original-replay-receipt.json',{**base,'source':ye['sources']['countyRegister']['url'],'originalPdfSha256':sha('yilan.pdf'),
 'officialAlreadyAcceptedThrough':148,'originalRowsMatched':2,'townsMatched':6,'candidateTownCellsMatched':12,
 'turnoutNotInRegister':True,'scope':'provenance only: live staging bytes compared, no production record change'})
