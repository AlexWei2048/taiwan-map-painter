#!/usr/bin/env python3
"""Read-only post-adoption PR293 scope replay, with source images independently visually checked."""
import sys, json, hashlib, subprocess
from pathlib import Path
from html.parser import HTMLParser
d, main, pages=map(Path,sys.argv[1:])
ev=json.loads((d/'evidence.json').read_text())
for n,r in ev['files'].items():
 assert hashlib.sha256((d/n).read_bytes()).hexdigest()==r['sha256']
class Text(HTMLParser):
 def __init__(self): super().__init__(); self.parts=[]
 def handle_data(self,s): self.parts.append(s)
p=Text();p.feed((d/'law.html').read_text());txt=''.join(''.join(p.parts).split())
for s in ['平地山胞及山地山胞各二人','僑居國外之國民選出者，二十九人','台灣省五八福建省一台北市一二高雄市八合計七九','農民團體五漁民團體二勞工團體五工業團體二商業團體二教育團體二合計一八']:
 assert s in txt,s
path='sources/history-expansion/legislative-1989-secondary-staging.json'
for f in [path,'history-coverage.js']: assert (main/f).read_bytes()==(pages/f).read_bytes()
a=json.loads((main/path).read_text()); city=ev['hsinchuCityRegional'];rows={x['district']:x for x in a['contests']}; c=rows[city['district']]
for x,y in zip(city['candidates'],c['candidates']):
 assert (x['number'],x['name'],x['gender'],x['votesStaging'],x['electedCityGazette'])==(y['number'],y['name'],y['gender'],y['votes'],y['elected_as_listed'])
 assert y['incumbent'] is None and y['nomination'] is None
assert len(c['candidates'])==6 and c['sourceSeats']==1
assert {r['number']:r['votesCityGazette']-r['votesStaging'] for r in city['candidates'] if r['votesCityGazette']!=r['votesStaging']}=={2:-5,4:54}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
profiles=ev['hsinchuCityStatistics']; assert len(profiles)==9
assert {k:profiles[0][k] for k in fields}==c['statistics']
assert sum(r['votes'] for r in c['candidates'])==profiles[0]['valid_votes']==117490
assert sum(r['votesCityGazette'] for r in city['candidates'])==117539
local=[x for x in a['localResearch']['localStats'] if x['pr']==293]
assert len(local)==8
for x,y in zip(local,profiles[1:]):
 assert x['county']=='新竹市' and x['ballot']==y['labelPrinted']
 assert all(x[k]==y[k] for k in fields)
 assert x['registered_voters']>=x['ballots_cast']==x['valid_votes']+x['invalid_votes']
s=ev['seats']
for group in ('minority','occupational'):
 for k,v in s[group].items(): assert sum(r['elected_as_listed'] for r in rows[k]['candidates'])==v
assert sum(s['regionalProvincesAndMunicipalities'].values())==a['groups']['regional']['elected_as_listed']==79
assert 79+4+18+29==s['naturalTotal']==130
q=json.loads((main/'reports/backfill-task-library.json').read_text())
active={t['taskId']:t for t in q['records']}; inactive={t['taskId']:t for t in q['inactiveLedger']}
assert active[ev['tasks']['hsinchuSource']]['verificationState']=='pending'
assert active[ev['tasks']['nationalVoteConflictUnclosed']]['auditStatus']=='conflict'
assert inactive[ev['tasks']['hsinchuGender']]['state']=='not_in_current_audit_needs_acceptance'
js="""const fs=require('fs'),assert=require('node:assert/strict'),m=require('./history-coverage.js').legislative1989Coverage(JSON.parse(fs.readFileSync('sources/history-expansion/legislative-1989-secondary-staging.json','utf8')));const r=m.counties.find(x=>x.county==='新竹市');assert.equal(r.status,'partial_verified');const n=(s)=>r.metrics.find(x=>x.label===s).complete;assert.equal(n('候选人性别'),6);assert.equal(n('新增地方非区域票四项统计（非全域票）'),32);assert.equal(n('正式推荐政党'),0);assert.equal(n('当届现任身份'),0);assert.equal(n('正式当选标记独立核实'),0);assert.equal(n('新增分乡镇候选票格（部分档案）'),0);console.log('PASS public runtime gender6, nonregional32, no formal nomination/incumbency/official election/day-geography promotion');"""
subprocess.run(['node','-e',js],cwd=pages,check=True)
print('PASS fresh 3 source files, six formal identities, 36 statistics, two retained conflicts, 101 direct plus 29 separate seats; no new data.')
