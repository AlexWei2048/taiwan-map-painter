const assert=require('node:assert/strict'), test=require('node:test'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'), coverage=require('../history-coverage.js'), norm=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
const evidencePath='sources/history-expansion/research/1990-hsinchu-city-council-returns/incumbency-official-term2-20261227.json';
const src='sources/history-expansion/research/1990-hsinchu-city-council-returns/returns-staging.json';
function get(p){return JSON.parse(fs.readFileSync(path.join(root,p),'utf8'))}
function fetcher(mutate){return async p=>({ok:true,json:async()=>{let d=get(p);if(p===evidencePath&&mutate)mutate(d);return d}})}
test('1990 Hsinchu official second-term service roster is an exact positive-only 17-person scope',async()=>{
 const result=await coverage.loadEarlyLocalCoverage('council',1990,norm,fetcher()), county=result.counties.find(x=>x.county==='新竹市'), c=county.hsinchu1990Returns;
 const original=get(src), evidence=get(evidencePath), key=x=>x.district+':'+x.number;
 assert.equal(evidence.official_roster.term2_member_count,25); assert.equal(c.candidates.filter(x=>x.incumbent===true).length,17); assert.equal(c.candidates.filter(x=>x.incumbent===null).length,32);
 assert.deepEqual(c.candidates.filter(x=>x.incumbent===true).map(x=>[key(x),x.name,x.votes]),evidence.matching_candidates.map(x=>[key(x),x.name,x.votes]));
 assert.deepEqual(c.candidates.map(x=>{let z={...x,incumbent:null};delete z.incumbentSource;return z}),original.candidates);
 assert.deepEqual(c.totals,original.totals);assert.deepEqual(c.districts,original.districts);
 assert.equal(c.candidates.find(x=>x.name==='李盈').incumbent,null);
 assert.equal(c.candidates.find(x=>x.name==='鄭萬信').elected,false);
 assert.equal(county.metrics.find(x=>x.label==='新竹市投票日现任').complete,17);
 const display=county.centralEarlySections.find(x=>x.title==='1990年新竹市议员逐人票表');assert.equal(display.rows.filter(x=>x[6]==='是').length,17);assert.equal(display.rows.filter(x=>x[6]==='待核').length,32);
 assert.equal(result.counties.length,17);
});
test('reject mismatched nominated names, ballot numbers, votes or incomplete term roster',async()=>{
 for(const mutate of [x=>x.matching_candidates[0].name='不同人',x=>x.matching_candidates[0].number=2,x=>x.matching_candidates[0].votes=2041,x=>x.official_roster.roster_by_district['東區'].pop(),x=>x.term_dates.next_term_start='1990-01-01'])await assert.rejects(()=>coverage.loadEarlyLocalCoverage('council',1990,norm,fetcher(mutate)),/1990新竹市第二届实际任职名录对账失败/);
});
