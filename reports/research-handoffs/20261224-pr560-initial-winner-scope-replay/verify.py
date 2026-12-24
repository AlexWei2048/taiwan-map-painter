#!/usr/bin/env python3
"""Replay PR 560's narrow published corroboration; no changes to production or queues.

Usage: python verify.py <court-html> <main-council-json> <pages-council-json>
  <main-history-local.js> <pages-history-local.js> <task-library.json>
  <main-evidence.json>
Fresh source: https://lawplayer.com/valuable-judgment/646b3d4cc3e2a9cc78b30ed6
The source is a published judgment transcript, not the absent initial notice.
"""
import hashlib, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def blob(p):
    b = p.read_bytes()
    return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()

court, asset, live, script, script_live, queue, evidence = map(Path,sys.argv[1:])
parser = Text()
parser.feed(court.read_text(encoding='utf-8'))
s=re.sub(r'\s+','', ''.join(parser.parts))
assert '尤憲榮、涂成財、張清忠、郭玉明均係民國（下同）八十三年一月二十九日經台東縣選區投票選出之第十三屆縣議員，於八十三年二月五日經台東縣選舉委員會公告當選' in s
assert '八十三年七月四日八十三東選一字第一八八九號函' in s
assert '中華民國八十六年七月十日' in s
assert asset.read_bytes()==live.read_bytes(), 'actual Pages council asset drift'
assert script.read_bytes()==script_live.read_bytes(), 'actual Pages runtime drift'
js=script.read_text()
assert "legacyCouncilUrl='assets/history-local-1994-council.json?" in js
assert 'for(const [ballot,originalName,votes,originalParty,gender,elected] of item.candidates)' in js
assert 'elected_official:elected' in js
assert 'function addLegacyCouncil(shard,archive)' in js

ev=json.loads(evidence.read_text())
assert ev['source']['original_notice_obtained'] is False
assert ev['initial_announcement_date']=='1994-02-05'
assert ev['polling_date']=='1994-01-29'
assert ev['source']['cited_letter_date']=='1994-07-04'
assert ev['source']['cited_letter']=='83東選一字第1889號'
assert ev['mainReview']['originalNoticeObtained'] is False
a=json.loads(asset.read_text())
[check]=[x for x in a['independent_source_checks'] if x.get('researchPR')==560]
assert check['status']=='judicial_partial_initial_winner_confirmation'
assert check['initial_announcement_date']==ev['initial_announcement_date']
assert check['election_date']==ev['polling_date']
assert check['source_url']==ev['source']['url']
assert check['taskId']==ev['taskId']
assert check['verified']['elected_count']==8
observations=[]
for r in ev['rows']:
    [c]=[c for d in a['districts'] if d['county']==ev['county'] and int(d['number'])==r['district'] and d['electorate']==r['electorate'] for c in d['candidates'] if int(c[0])==r['number'] and c[1]==r['name']]
    [verified]=[v for v in check['verified']['candidates'] if (v['district'],v['electorate'],v['ballot'],v['name'])==(r['district'],r['electorate'],r['number'],r['name'])]
    assert c[5] is r['elected_initial'] is verified['elected'] is True
    observations.append({**r,'existing_votes_not_reverified':c[2]})
assert len(observations)==4
tasks=[t for t in json.loads(queue.read_text())['records'] if t.get('county')=='台东县' and t.get('year')==1994 and t.get('office')=='council']
[t]=[t for t in tasks if t['taskId']==ev['taskId']]
assert t['field']=='source_verification' and t['verificationState']=='pending'
assert any(t['field']=='boundary_verification' for t in tasks)
assert any(t['field']=='independent_roster' for t in tasks)
print(json.dumps({
    'courtFreshSha256':digest(court),'currentFormalSha256':digest(asset),'currentFormalGitBlob':blob(asset),
    'currentRuntimeSha256':digest(script),'currentRuntimeGitBlob':blob(script),
    'publicAssetMatch':True,'publicRuntimeMatch':True,'initialElectionDate':ev['polling_date'],
    'initialNoticeDate':ev['initial_announcement_date'],'newDataValues':0,
    'observations':observations,'remainingCountyTaskIds':sorted(t['taskId'] for t in tasks),
    'remainingCountyTaskCount':len(tasks),'sourceVerificationTask':ev['taskId'],
    'originalNoticeObtained':False,'finalWinnerGeometryVerified':False
},ensure_ascii=False,indent=2))
