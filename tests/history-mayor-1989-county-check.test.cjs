'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const run=mutate=>H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(mutate));
test('1989 全部21县市的四项统计与完整度指标一致，桃园沿用两版年报',async()=>{
 const out=await run();
 a.equal(out.all.earlyMayor1989.length,21);
 for(const e of out.counties.filter(x=>x.earlyMayor1989)){
  const [c]=e.earlyMayor1989;
  a.equal(out.all.earlyMayor1989.find(r=>r.county===c.county),c);
  const {registered_voters:r,ballots_cast:b,valid_votes:v,invalid_votes:i}=c;
  a.equal(+[r,b,v,i].every(Number.isInteger),e.metrics.find(m=>m.label==='县市完整投票统计').complete,c.county);
  if(c.county!=='桃園縣')continue;
  a.deepEqual([r,b,v,i],[788588,595885,574198,21687]);
  a.equal(v+i,b);a.ok(b<=r);a.equal(c.candidates.reduce((s,x)=>s+x.votes,0),v);
  a.equal(c.candidates[1].elected,null);a.equal(c.candidates[1].incumbent,null);
  a.equal(e.status,'partial_verified');
 }
});
test('南投性别汇总冲突保留原值，票数仍闭合',async()=>{
 const e=(await run()).counties.find(x=>x.county==='南投县'),[d]=e.earlyMayor1989;
 a.deepEqual(d.candidates.map(c=>c.gender),['男','男','男']);
 a.deepEqual(d.candidates.map(c=>c.votes),[131444,135743,2130]);
 a.equal(d.valid_votes,269317);
 a.equal(e.status,'conflict');a.equal(e.verificationStatus,'conflict');
 a.ok(e.earlyAuditGaps.some(g=>g.status==='conflict'&&g.field==='gender'&&g.note.includes('2男1女')));
});
test('南投原表性别栏被改写时拒绝继续使用旧证据',async()=>{
 await a.rejects(run((d,p)=>{
  if(p.endsWith('/nantou-yearbook-executive-legislative/evidence.json'))
   d.records.find(x=>x.office==='mayor'&&x.election_date==='1989-12-02').candidate_counts_as_printed.male=3;
 }),/南投县长年报来源不符/);
});
