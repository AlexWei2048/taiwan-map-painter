import json,gzip
from pathlib import Path
root=Path('/tmp/islnext/main');rp=root/'reports/research-handoffs/20261222-1996-2000-president'
f=root/'assets/village-elections/1996-president-regional/10011.json';s=json.loads(f.read_text());held=[x for x in s['units'] if x['statistics']['invalid_votes']<0];assert len(held)==1 and held[0]['id']=='10:011:00:010:0011'
h=held[0];assert h['id'] not in s['historicalReferenceScope']['unitCodes']
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
write(rp/'held-original-conflict.json',{'scope':'1996-03-23 原台南县新营市兴安里；原CEC直取和固定电子原始表同为-9无效票，票数98、实投89；不能当作有效统计。其余25新营行独立核对，不将原件负值修为零。','unit':h})
s['units']=[x for x in s['units'] if x['id']!=h['id']];s['coverageScope']='tn1996_one_original_unit_conflict';s['coverage']={'status':'partial','excludedOriginalUnits':1,'remainingTown':'新营市','remainingUnit':'兴安里','reason':'原表无效票-9，候选人有效票98大于实投89；待正式更正或纸本复核。'};write(f,s)
p=root/'assets/village-elections/manifest.json';m=json.loads(p.read_text());d=next(x for x in m['datasets'] if x['id']=='1996-president-regional');e=next(x for x in d['counties'] if x['code']=='10011');e['units']-=1;e['villages']-=1;d['unitCount']-=1;d['candidateVoteCells']-=4;write(p,m)
p=rp/'summary.json';v=json.loads(p.read_text());v['1996']['10011']['units']-=1;v['1996']['10011']['votes']-=4;v['1996']['10011']['stats']-=4;v['1996']['10011']['heldOriginalConflict']=1;write(p,v)
p=rp/'registry-pins.json';v=json.loads(p.read_text());v['1996']['10011']['rows']-=1;write(p,v)
p=rp/'scope-index.json.gz';v=json.loads(gzip.decompress(p.read_bytes()));del v['1996-10011'][h['id']];p.write_bytes(gzip.compress(json.dumps(v,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
p=root/'history-village-core.js';t=p.read_text();a=t.index('const president1996Reference=');b=t.index('const president1996Version=',a);seg=t[a:b].replace('"10011":{"county":"台南县","rows":530','"10011":{"county":"台南县","rows":529');assert seg!=t[a:b];t=t[:a]+seg+t[b:];p.write_text(t)
p=root/'scripts/village-reconciliation.cjs';t=p.read_text();a=t.index(' if([1996,2000]');b=t.index(' if(s.year===2005',a);seg=t[a:b]
seg=seg.replace('  record(c,s.units,con,cv);','''  const partial=s.year===1996&&s.countyCode==='10011';
  if(partial&&(s.coverageScope!=='tn1996_one_original_unit_conflict'||s.coverage?.excludedOriginalUnits!==1))return {checks,issues:[...issues,{scope:c,field:'held_original_conflict',state:'conflict'}]};
  const held=partial?read('reports/research-handoffs/20261222-1996-2000-president/held-original-conflict.json',p=>JSON.parse(fs.readFileSync(p))).unit:null;
  if(held&&(held.id!=='10:011:00:010:0011'||held.statistics.invalid_votes!==-9||held.statistics.valid_votes!==98||held.statistics.ballots_cast!==89||s.units.some(u=>u.id===held.id)))return {checks,issues:[...issues,{scope:c,field:'held_original_conflict',state:'conflict'}]};
  const sub=(p,v)=>{const q={...p},w={...v};for(const k of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])q[k]-=held.statistics[k];for(const [id,n] of held.votes){const no=ds.candidacies.find(a=>a.candidacy_id===id)?.ballot_number;w[no]-=n;}return [q,w];};
  record(c,s.units,...(partial?sub(con,cv):[con,cv]));''').replace('record(town,s.units.filter(u=>u.town===town),p,v);','record(town,s.units.filter(u=>u.town===town),...(partial&&town===held.town?sub(p,v):[p,v]));')
t=t[:a]+seg+t[b:];p.write_text(t)
p=root/'scripts/village-evaluation.cjs';t=p.read_text();i=t.index('\n const notices=[');block="""
 for(const r of recorded.filter(r=>r.year===1996&&r.office==='president'&&r.countyCode==='10011')){
  const s=read(r.file);if(s.coverageScope!=='tn1996_one_original_unit_conflict'||s.coverage?.excludedOriginalUnits!==1)throw Error('1996台南原件冲突隔离范围不符');
  r.state='partial';r.status.votes=r.status.statistics='partial_verified';
  tasks.push({id:'village:'+r.id+':held-xingan-0011',year:1996,office:'president',ballot:'regional',county:r.county,town:'新营市',state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
 }
"""
p.write_text(t[:i]+block+t[i:])
p=root/'history-villages.js';t=p.read_text();i=t.index(' const hasKhReportingSplit=');t=t[:i]+""" const held1996=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='tn1996_one_original_unit_conflict');
 if(held1996){const x=note('1996年原台南县新营市兴安里：原件有效98票、实投89票、无效票-9，暂不纳入村里统计；其余原统计单元保留。本级统计非全县完整汇总，上级原表不改。');x.id='villageTainan1996PartialScope';host.append(x);}
"""+t[i:];p.write_text(t)
p=root/'tests/early-president-village.test.cjs';t=p.read_text().replace('[7510,30040,30040,2901,0,17]','[7509,30036,30036,2901,0,17]');p.write_text(t)
