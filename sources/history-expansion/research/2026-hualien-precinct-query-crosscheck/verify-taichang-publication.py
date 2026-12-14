"""Pin the Taichang reporting-scope hold separately from the published original vote tallies."""
import collections, hashlib, json, re, subprocess, sys
from pathlib import Path as P
main,live,docs,base=sys.argv[1:]
main,live,docs=map(P,(main,live,docs))
r=P(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_bytes())
known=read(r/'sources.json')
for n,x in known.items():assert sha((docs/n).read_bytes())==x['sha256'],n
old=docs/'2009-setup.pdf'
assert sha(old.read_bytes())=='d9aa1054c513951de6e2f771ab9a146d8e4b4ccb9bb1eabdf219cebf826f9913'
p6=subprocess.check_output(['pdftotext','-f','6','-l','6','-layout',str(old),'-']).decode()
prior={str(n):t for n,t in re.findall(r'第(24[01])投開票所[^\n]+?(泰昌里[^\n]+?)\s*$',p6,re.M)}
assert prior=={'240':'泰昌里1-10鄰、14鄰(玉里榮民醫院)','241':'泰昌里11-20鄰、14鄰(玉里醫院)'}
v=read(r/'yuli-taichang.json')
o=v['unresolvedOverlap']
assert o['stations']==['0304','0305'] and o['neighbor']==14 and o['legalPlacement'] is None
for k,g in v['scopedTboxEvidence'].items():
    assert g['0304'][0]['neighbors']=='1-10,14' and g['0305'][0]['neighbors']=='11-20'
    assert all(x[0]['villageCode']=='004' and x[0]['dept']=='030' for x in g.values())
reports=[]
for z in v['ballots']:
    n=z['dataset']+'.json'; mb=(main/n).read_bytes()
    assert mb==(live/n).read_bytes(),n
    d=json.loads(mb);[unit]=[x for x in d['units'] if x['id']==z['unitId']]
    assert unit['statistics']==z['publishedVillageAggregate'] and sorted(unit['stationIds'])==o['stations']
    votes=collections.Counter()
    for s in z['stations']:votes.update(s['votesByBallotNo'])
    ids={q['id']:str(q['number']) for q in d['candidates']}
    assert dict(votes)=={ids[k]:total for k,total in unit['votes']}
    assert {k:sum(s['statistics'][k] for s in z['stations']) for k in unit['statistics']}==unit['statistics']
    reports.append(dict(dataset=z['dataset'],path=f'assets/village-elections/{z["dataset"]}/10015.json',
        exactMainAndLiveSha256=sha(mb),unitId=z['unitId'],stations=z['stations'],
        originalOpeningStatistics=unit['statistics'],dataVersion='first_count_not_judicial_recount' if 'mayor' in n else 'first_count'))
assert len(reports)==5
print(json.dumps(dict(base=base,firstCountOnly=reports,verifiedScopeOverlap=o,
 historicalEvidence=dict(year=2009,url='https://web.cec.gov.tw/api/file/ef36ce58-e531-48a9-9a7d-1ef7d7d68e38.pdf#page=6',sha256=sha(old.read_bytes()),physicalPage=6,oldScopes=prior,
 conclusion='2009公告按医院注明两段第14邻；这不是2026的逐户分所依据，不得把旧号或医院标签套入0304/0305。'),
 recountEvidence=dict(case='115年度選聲字第1號',officialProcedure='https://www.judicial.gov.tw/tw/cp-1888-1662002-91d33-1.html',
 disposition='本包不含法院复验逐所票或更新证明；台账保留509为县长原始开票，不能标为重计或依旧数推分。'),
 action='keep_2026_neighborhood_14_unresolved_leave_published_ballots_unchanged'),ensure_ascii=False,indent=2,sort_keys=True))
