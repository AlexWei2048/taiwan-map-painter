#!/usr/bin/env python3
"""Reconcile six visually confirmed blanks in a mixed official register, and repair regression contracts."""
import json
from pathlib import Path
from copy import deepcopy

def load(p): return json.loads(Path(p).read_text('utf8'))
def write(p,j): Path(p).write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n','utf8')
def edit(p,a,b,count=1):
    f=Path(p); s=f.read_text('utf8')
    assert s.count(a)==count,(p,a,s.count(a))
    f.write_text(s.replace(a,b),'utf8')
source='sources/history-1994-township.json'
runtime='assets/history-local-1994.json'
review='sources/history-1994-township-reviewed-registers-20261202.json'
limited='sources/history-1994-penghu-yilan-evidence-20261202.json'
a=load(source); r=load(runtime); v=load(review); e=load(limited)
orig_a=deepcopy(a);orig_r=deepcopy(r)
y=next(c for c in a['counties'] if c['county']=='宜蘭縣')
official=next(c for c in v['counties'] if c['county']=='宜蘭縣')
assert len(official['pages'])==1 and official['pages'][0]['pdfPage']==1
rows=official['pages'][0]['rows']
assert len(rows)==25 and sum(x[5] is not None for x in rows)==19
blanks=[x for x in rows if x[5] is None]
assert len(blanks)==6 and y['results_url']==e['yilan']['source_url']==official['sourceUrl']
assert [[t,n,name,votes,bool(win)] for t,n,name,votes,win,p,g in blanks]==e['yilan']['rows']
contests={d['contest_id']:d for d in r['contests'] if d['election_id']=='1994-township' and d['county_name']=='宜兰县'}
assert len(contests)==12
changes=[]
for town,number,name,votes,win,party,gender in blanks:
    d=next(x for x in y['districts'] if x['town']==town)
    c=next(x for x in d['candidates'] if x[0]==number)
    assert c==[number,name,None,gender,votes,bool(win)],c
    m=[x for x in r['candidacies'] if x['contest_id'] in contests and x['candidate_name_official']==name and int(x['ballot_number'])==number]
    assert len(m)==1
    x=m[0]; assert x['votes']==votes and x['elected_official']==bool(win) and x['gender']==gender
    assert x['party_name_official'] is None and x['party_name']=='政党资料缺失'
    assert contests[x['contest_id']]['district_name_official']==town
    rr=[q for q in r['rows'] if q['type']=='township' and q['county']=='宜兰县' and q['name']==x['candidate_name'] and q['town']==contests[x['contest_id']]['district_name'] and int(q['number'])==number]
    assert len(rr)==1 and rr[0]['party']=='政党资料缺失' and rr[0]['votes']==votes and rr[0]['elected']==bool(win)
    evidence=d['party_recommendation_evidence'][str(number)]
    assert evidence==x['party_recommendation_evidence'] and evidence['image_verified'] is True and evidence['party_recommendation'] is None
    c[2]='無黨籍'; x['party_name']='无党籍'; x['party_name_official']='無黨籍'; rr[0]['party']='无党籍'
    evidence.update(original_party_recommendation=None,party_recommendation='無黨籍',interpretation='official_mixed_page_blank_means_no_party_recommendation',note='原件第1頁25名候選人中19人明列推薦政黨；6人欄位確為空白，依2026-12-02確認的清冊口徑記作無黨籍（無政黨推薦），非推斷其私人黨員身分。')
    x['party_recommendation_evidence']=deepcopy(evidence)
    changes.append({'town':town,'number':number,'name':name,'votes':votes,'elected':bool(win),'source_page':1,'original_party':None,'accepted_party':'無黨籍','candidate_id':x['candidacy_id']})
assert len(changes)==6
assert sum(c['votes'] for c in r['candidacies'] if c['contest_id'] in contests)==210947
assert r['contests']==orig_r['contests'] and r['partialTownshipReturns']==orig_r['partialTownshipReturns'] and r['townProfiles']==orig_r['townProfiles']
assert all(x['party_name']!='政党资料缺失' for x in r['candidacies'] if x['contest_id'] in contests)
# Original transcription deliberately remains null.
official['note']='宜兰县选委会官方清册；6个原栏空白保留在转录中，依据同页19个明确推荐政党判定为无党籍。'
e['yilan']['decision']='同页19人明列推荐政党，6人原栏空白按无党籍（无政党推荐）处理；原始转录仍为null。'
e['yilan']['status']='resolved_official_mixed_page_blank'
write(source,a);write(runtime,r);write(review,v);write(limited,e)
write('reports/1994-yilan-blank-party-resolution-20261202.json',{'source':official['sourceUrl'],'page':1,'named_party_rows':19,'blank_rows':6,'changes':changes,'unchanged_vote_sum':210947,'candidates':25,'contests':12})
p='scripts/import_1994_original_return_checks.cjs'
edit(p,"// Explicitly verify the original archive's six blank party fields; null is not no-party.","// The six original mixed-page blank fields have been adjudicated as no recommendation; preserve the literal blanks in the evidence.")
edit(p,"const blanks=a.districts.flatMap(d=>d.candidates.filter(c=>c[2]===null).map(c=>[d.town,c[0],c[1],c[4],c[5]]));","const blanks=a.districts.flatMap(d=>d.candidates.filter(c=>d.party_recommendation_evidence?.[String(c[0])]?.interpretation==='official_mixed_page_blank_means_no_party_recommendation'&&c[2]==='無黨籍').map(c=>[d.town,c[0],c[1],c[4],c[5]]));")
p='scripts/import_1994_township_reviewed_checks.cjs'
edit(p,'// Independent page-transcribed register checks. Never fill unknown party from a blank.','// Independent page-transcribed register checks. Only reviewed mixed official pages authorize blank-to-independent.')
edit(p,"const c=m[0],partyExpected=party===null?null:party==='無'?'无党籍':norm(party);","const c=m[0],adjudicated=party===null&&f.county==='宜蘭縣'&&p.pdfPage===1&&p.rows.some(row=>row[5]!==null)&&c.party_recommendation_evidence?.interpretation==='official_mixed_page_blank_means_no_party_recommendation',partyExpected=adjudicated?'无党籍':party===null?null:party==='無'?'无党籍':norm(party);")
edit(p,"if(partyExpected===null)blank.push","if(party===null)blank.push")
edit(p,"(party===null?'candidate_votes:':'candidate_record:')","(partyExpected===null?'candidate_votes:':'candidate_record:')")
edit(p,"(party===null?'得票核对（党籍原表空白）':'政党、性别、票数、当选核对')","(partyExpected===null?'得票核对（党籍原表空白）':'政党、性别、票数、当选核对')")
edit('history-local.js',"year===1994?'66'","year===1994?'67'")
edit('history-loader.js',"'history-local.js':'20261202-town-evidence-reconcile1'","'history-local.js':'20261202-yilan-blank-party1'")
for page in ['index.html','map-v60.html']:
    edit(page,'history-loader.js?v=20261202-town-evidence-reconcile1','history-loader.js?v=20261202-yilan-blank-party1')
# Add positive and negative data regression assertions.
Path('tests/history-1994-yilan-blank-party.test.cjs').write_text("""'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../sources/history-1994-township.json'),r=require('../assets/history-local-1994.json'),v=require('../sources/history-1994-township-reviewed-registers-20261202.json');
test('Yilan mixed official register resolves six recommendation blanks without treating all unknowns as independents',()=>{
 const y=a.counties.find(c=>c.county==='宜蘭縣'),p=v.counties.find(c=>c.county==='宜蘭縣').pages[0];
 const blanks=p.rows.filter(x=>x[5]===null);assert.equal(blanks.length,6);assert.equal(p.rows.filter(x=>x[5]!==null).length,19);
 for(const [town,n,name,votes,win] of blanks){const d=y.districts.find(d=>d.town===town),c=d.candidates.find(c=>c[0]===n);assert.deepEqual(c,[n,name,'無黨籍','男',votes,!!win]);const rr=r.candidacies.find(x=>x.candidate_name_official===name&&x.contest_id.startsWith('1994-township:宜兰县:')&&+x.ballot_number===n);assert.deepEqual([rr.party_name,rr.votes,rr.elected_official],['无党籍',votes,!!win]);assert.equal(rr.party_recommendation_evidence.original_party_recommendation,null)}
 assert.ok(r.candidacies.some(x=>x.contest_id.startsWith('1994-township:台东县:')&&x.party_name_official===null));
});
""",'utf8')
print('YILAN verified six source, asset and row changes; original blank transcription preserved')
