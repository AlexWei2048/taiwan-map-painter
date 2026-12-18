"""Generate a review-only provenance replacement for Kaohsiung Taoyuan District."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

research, archive, notice, court, history, queue = map(Path, sys.argv[1:7])
base_sha = sys.argv[7]
output = Path(sys.argv[8])

def load(p):
    return json.loads(p.read_bytes())

def digest(p):
    return sha256(p.read_bytes()).hexdigest()

stored = load(research/'kaohsiung-source-review.json')
byte_replay = subprocess.check_output([sys.executable,str(research/'verify-kaohsiung.py'),
                                     *map(str,(archive,notice,court,history))])
fresh = json.loads(byte_replay)
court_path = fresh['sources']['court']['url']
prior_html = stored['sources']['court']['retrievedHtmlSha256']
fresh_html = fresh['sources']['court']['retrievedHtmlSha256']
assert fresh_html == digest(court)
fresh['sources']['court']['retrievedHtmlSha256'] = prior_html
assert fresh == stored, 'Evidence changed beyond court HTML bytes; review before applying'
fresh['sources']['court']['retrievedHtmlSha256'] = fresh_html
history_doc = load(history)
target='township:64000:64000370'
(index,contest), = [(i,r) for i,r in enumerate(history_doc['contests']) if r['contest_id']==target]
taoyuan, = [r for r in fresh['research'] if r['contestId']==target]
assert taoyuan['sheet']=='桃源區' and taoyuan['excelTownTotalRow']==6
stats=taoyuan['openingStatistics']
previous=contest['registered_voters_source']
assert previous['kind']=='unique_residual' and previous['pendingDirectTable'] is True
assert stats['registered_voters']==3377==contest['registered_voters']
assert sum((contest['registered_voters_male'],contest['registered_voters_female']))==3377
assert previous['countyTotal']-sum(previous['otherDistrictElectorates'].values())==3377
assert taoyuan['courtRecount']['changedFields']==0
assert all(r['intendedUse']=='source_verification_not_new_votes' for r in fresh['research'])
q=load(queue)
keys=sorted(r['id'] for r in q['tasks'] if r['year']==2026 and r['office']=='township'
            and r['county']=='高雄市' and r['town'] in {'茂林区','桃源区','那玛夏区'})
assert len(keys)==3
candidate={'status':'candidate_only','researchPR':887,'verifiedMain':base_sha,
  'historySha256':digest(history),'electionDate':'2026-11-28','countyCode':'64000',
  'taskIdsContextOnly':keys,'changedVoteCells':0,'changedNumericStatistics':0,
  'sourceCandidate':{'target':'assets/history-2026.json',
     'findBy':{'contest_id':target},'pointerAtVerifiedMain':f'/contests/{index}/registered_voters_source',
     'requiresStatValue':{'registered_voters':3377},'expected':previous,
     'proposed':{'kind':'direct_cec_workbook','url':fresh['sources']['cec']['zip'],
       'workbook':fresh['sources']['cec']['workbook'],'archiveSha256':fresh['sources']['cec']['zipSha256'],
       'workbookSha256':fresh['sources']['cec']['workbookSha256'],
       'sheet':'桃源區','cell':'N6','registeredVotersOriginal':'3,377','pendingDirectTable':False,
       'supersededEvidence':previous},
     'rationale':'同一票种、当届官方工作簿直接印有3,377名选民；与旧差额及项目既有男女分项一致。仅替换原值来源说明，不改变数字。'},
  'sourceReview':{'primary':{'cec':{'status':'record','value':3377,'locator':'桃源區!N6'},
                             'nccu':{'status':'unchecked'},'taiwanvotes':{'status':'unchecked'}},
                   'scope':'此核验只针对桃源区长选举人总数；网页司法复验不充当选民分母依据'},
  'courtReplay':{'url':court_path,'previousHtmlSha256':prior_html,'freshHtmlSha256':fresh_html,
                 'structuredResultUnchanged':True,
                 'limitation':'区级法院重计，不生成逐所司法重计票表'},
  'threeDistrictEvidence':fresh['research'],
  'winnerNotice':fresh['sources']['winnerNotice'],
  'remaining':['主 Chat 以 contest_id 重定位、测试数据加载器并决定是否接纳来源替换。',
               '不改变三名当选者、所别、边界、统计值或村里任务状态。']}
output.write_text(json.dumps(candidate,ensure_ascii=False,indent=2,sort_keys=True)+'\n',encoding='utf-8')
print(target,index,stats['registered_voters'],len(keys),sum(r['precinctRows'] for r in fresh['research']))
