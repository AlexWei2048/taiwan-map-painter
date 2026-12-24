// Independent comparison against current released files and the exact archived PR #192 CSV.
const fs=require('node:fs');const assert=require('node:assert/strict');
const root=process.argv[2]||'.';
const read=p=>JSON.parse(fs.readFileSync(root+'/'+p,'utf8'));
const a=read('assets/history-president-1996.json'), b=read('sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),d=b.districts.find(x=>x.county==='澎湖縣');
const norm=s=>s.replaceAll('鄉','乡').replaceAll('縣','县').replaceAll('馬','马').replaceAll('嶼','屿');
const csv=fs.readFileSync(root+'/sources/history-expansion/research/1996-penghu-two-ballots-period/comparison.csv','utf8').trim().split('\n').slice(1).map(s=>s.split(','));
assert.equal(csv.length,70);
for(const [date,office,page,area,field,print,base,delta,compare] of csv){let county=area==='澎湖縣',val;
 if(office==='president'){
  if(field==='公民數'){val=county?a.contests.find(x=>x.county_name==='澎湖县').registered_voters:a.townProfiles.find(x=>x.county==='澎湖县'&&x.town===norm(area))?.registered_voters;}
  else{let number=field.split('_')[1];val=a.rows.find(x=>x.county==='澎湖县'&&x.town===(county?'':norm(area))&&x.number===number)?.votes;}
 }else{let x=county?d:d.towns.find(x=>x.town===area);if(field==='公民數')val=x.registered_voters;else{let number=+field.split('_')[1];val=(county?x.candidates:x.votes).find(x=>x.number===number)?.votes;}}
 assert.equal(val,+base,[office,area,field].join(' / '));
 if(print&&compare==='printed_votes_match')assert.equal(+print,val);
}
const newer=[['馬公市',35171,9072,5950,3386,5076],['湖西鄉',9666,2265,1653,1449,845],['白沙鄉',6788,1812,848,646,622],['西嶼鄉',6500,1262,962,562,937],['望安鄉',2739,562,204,213,205],['七美鄉',2240,534,86,295,255],['澎湖縣',63104,15507,9703,6551,7940]];
for(const [area,registered,...votes] of newer){const county=area==='澎湖縣';const x=county?d:d.towns.find(x=>x.town===area);assert.equal(x.registered_voters,registered);assert.deepEqual((county?x.candidates:x.votes).map(v=>v.votes),votes);}
assert.deepEqual([d.registered_voters,d.ballots_cast,d.valid_votes,d.invalid_votes],[63104,40923,39701,1222]);
assert.deepEqual(d.candidates.filter(x=>x.elected).map(x=>[x.number,x.votes]),[[1,15507],[2,9703]]);
// Later printed count is not inferred from the earlier, different print.
assert.deepEqual([35208,9671,6789,6508,2740,2243].map((x,i)=>x-newer[i][1]),[37,5,1,8,1,3]);
assert.equal(63159-newer[6][1],55);
console.log('PASS 70 original comparisons, 28 independently printed later vote values, seven later citizens counts, county four count controls and two existing winners; no new data.');
