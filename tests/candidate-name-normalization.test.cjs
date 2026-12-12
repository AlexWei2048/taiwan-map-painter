const {test}=require('node:test'),assert=require('node:assert/strict');
const N=require('../candidate-name-normalization.js'),raw=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const convert=s=>N.convert(s,raw);
test('Preserve documented 乾 names from historical source spellings and current display names',()=>{
 for(const [official,display] of N.pairs){assert.equal(convert(official),display);assert.equal(convert(display),display)}
 assert.equal(convert('候選人：蕭文乾'),'候选人：萧文乾');
});
test('Only documented legacy aliases are corrected; real 干 and normal words remain',()=>{
 const snapshot=require('../assets/history-2022.json');
 for(const [wrong,correct] of Object.entries(N.aliases)){
  const records=snapshot.candidacies.filter(c=>c.candidate_name===wrong||c.candidate_name===correct);
  assert.equal(records.length,1);
  assert.equal(convert(records[0].candidate_name),correct);
  assert.equal(convert(records[0].candidate_name_official),correct);
 }
 assert.equal(convert('多烈-尤干'),'多烈-尤干');assert.equal(convert('乾燥'),'干燥');
});

test('Correct previously cached name strings without changing unrelated text',()=>{
 const mayor=require('../assets/history-trend-summary-v1/mayor-0.json');
 const township=require('../assets/history-trend-summary-v1/township-0.json');
 const cache=JSON.stringify([mayor,township]);
 for(const [wrong,correct] of Object.entries(N.cachedAliases)){assert.ok(cache.includes('"name":"'+wrong+'"'));assert.equal(N.correct(wrong),correct)}
 assert.equal(N.correct('魏耀干 · 乾燥 · 多烈-尤干'),'魏耀乾 · 乾燥 · 多烈-尤干');
});

test('Preserve 乾 in the nested 1994 Hsinchu council archive',()=>{
 const archive=require('../assets/history-local-1994-council.json');
 const district=archive.districts.find(d=>d.county==='新竹縣'&&d.number===4);
 const row=district.candidates.find(c=>c[0]===3);
 assert.equal(row[1],'莊乾槿');assert.equal(row[2],3463);
 assert.equal(convert(row[1]),'庄乾槿');assert.equal(convert('庄乾槿'),'庄乾槿');
});
