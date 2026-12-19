"""Read-only #622 verification. See REPLAY.md for the input names and URLs."""
import hashlib
import html
import json
import re
from pathlib import Path

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def compact(path):
    raw = Path(path).read_bytes()
    for encoding in ('utf-8-sig', 'cp950'):
        try:
            text = raw.decode(encoding)
            return ''.join(html.unescape(re.sub('<[^>]+>', ' ', text)).split())
        except UnicodeDecodeError:
            pass
    raise RuntimeError(path)

base = '78c81dac032e9ca11d89b8e4930c516eb1d23344'
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
main = json.loads(Path('production.json').read_text())
assert sha('production.json') == sha('online.json')
case = next(r for r in main['contests'] if r['id'] == e['contestId'])
record = case['partial_candidate_returns']
winner, loser = record['rows']
assert case['date'] == e['date'] and case['term'] == e['term']
assert record['rosterComplete'] and record['expectedCandidates'] == 2
assert all(winner[k] == v for k,v in e['record'].items())
assert winner['partySource'] == e['source']['url']
assert winner['winnerSource'] == e['delta']['winnerSource']['old']
assert loser['name'] == '黃寶川' and loser['elected'] is False and loser['votes'] is None and loser['party'] is None
assert all(r['number'] is None for r in record['rows']) and case['turnout'] is None
main_e = json.loads(Path('main-evidence.json').read_text())['sources']['notice2007']
assert (main_e['document'],main_e['publicationDate'],main_e['sha256']) == (e['source']['noticeNumber'],e['source']['noticeDate'],e['source']['sha256'])
task = next(r for r in json.loads(Path('by-election-backfill-queue.json').read_text())['records'] if r['taskId']==e['taskId'])
assert task['field']=='tickets' and task['research']['state']=='pending'
meta=record['verifiedWinnerVoteEvidence']
assert meta['winnerVote']==4520 and meta['recordedTurnoutPercent']==57.46
assert sha('minutes243.html')==meta['qualificationSha256'] and sha('minutes244.html')==meta['sourceSha256']
m243,m244=map(compact,('minutes243.html','minutes244.html'))
assert '線西鄉鄉長補選計有蔡麗娟、黃寶川等2人完成登記' in m243
assert '3月30日上午10時準時參加候選人姓名號次抽籤' in m243
assert '線西鄉長補選由蔡麗娟女士得票4,520票當選' in m244
assert '線西鄉長補選投票率為57.46％' in m244
assert '彰選四字第09612501991–3號函' in m244
assert '提請審定。辦法：審定通過後，如期公告當選人名單並頒發當選證書。決議：照案通過。' in m244
print(json.dumps({
 'main':base,'queue':'by-election','taskId':e['taskId'],'contestId':e['contestId'],
 'status':'evidence-only-partly-absorbed-no-production-candidate',
 'alreadyAbsorbed':{'winnerName':winner['name'],'party':winner['party'],'winnerVotes':winner['votes'],'winnerElected':winner['elected'],'loserName':loser['name'],'loserElected':loser['elected'],'sameNoticeArchivedInMainEvidence':main_e},
 'receipts':{'mainAndOnlineSha256':sha('production.json'),'mainResearchEvidenceSha256':sha('main-evidence.json'),'source243Sha256':sha('minutes243.html'),'source244Sha256':sha('minutes244.html'),'source243':meta['qualificationSource'],'source244':meta['source']},
 'leadsNotCandidates':[
  {'date':'2007-03-30','timeLocal':'10:00','document':'候選人姓名號次抽籤','source':meta['qualificationSource'],'locator':'捌一（一）','status':'scheduled-not-actual-result'},
  {'date':'2007-04-04','documentAsPrinted':'彰選四字第09612501991–3號函','scope':'線西鄉長、和美鎮和南里、田中鎮新庄里選務作業中心；是競選辦事處函件，並非票表','source':meta['source'],'locator':'捌二（四）','status':'archival-index-lead'}
 ],
 'notIndependentlyReacquiredThisRound':['signed notice archived copy: download failed; retained old SHA, no new hash'],
 'notNew':['two names, 4520, 57.46%, winner party, archived gazette locator/number/date'], 
 'held':['loser vote and formal party', 'both ballot numbers', 'registered, cast, valid and invalid'], 
 'noInference':'57.46% rounded turnout and campaign account counts cannot produce any of the four vote statistics; 38/39 station references pool simultaneous elections and cannot be applied to Xianxi.'
},ensure_ascii=False,indent=2,sort_keys=True))
