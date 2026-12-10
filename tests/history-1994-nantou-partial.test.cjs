'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const source=require('../sources/history-1994-township.json');
const published=require('../assets/history-local-1994.json');
test('1994 Nantou six additional term-roster winners preserve identity and receive gazette votes',()=>{
 assert.deepEqual(source.partial_counties,published.partialTownshipReturns);
 const batch=source.partial_counties.filter(x=>x.county==='南投縣'&&x.supplement_type==='historical_term_roster_winners_only');
 const expect=new Map([['南投市','林俊梧'],['草屯鎮','賴忠政'],['埔里鎮','張鴻銘'],['竹山鎮','許文欽'],['鹿谷鄉','林民政'],['仁愛鄉','沈明德']]);
 const winners=batch.flatMap(x=>x.winners||[]);
 const original=winners.filter(w=>expect.has(w.town));
 assert.equal(original.length,expect.size);
 for(const w of original){
  assert.equal(w.name,expect.get(w.town),w.town);
  assert.ok(w.source_url.startsWith('https://'));
  assert.equal(w.ballot_number,null,w.town+' ballot');
  assert.ok(w.votes>0);assert.ok(w.party_recommendation);
  assert.equal(w.gender,w.town==='仁愛鄉'?null:'男',w.town+' gender');
  if(w.gender){assert.match(w.gender_source_url,/^https:/);assert.ok(w.gender_source_locator);assert.ok(w.gender_method);}
  assert.ok([true,false,null].includes(w.incumbent_at_election));
 }
 assert.equal(new Set(original.map(w=>w.town)).size,expect.size);
 assert.equal(new Set(winners.map(w=>w.town)).size,winners.length);
 assert.equal(published.contests.filter(x=>x.election_id==='1994-township').length,105);
 assert.ok(source.partial_counties.some(x=>x.county==='南投縣'&&x.winners?.some(w=>w.town==='集集鎮'&&w.name==='林明溱')));
});

test('1994 Taichung Longjing incumbent and Qingshui incumbent have original gazette evidence',()=>{
 const counties=source.partial_counties.filter(x=>x.county==='臺中縣');
 const longjing=counties.flatMap(x=>x.winners||[]).find(x=>x.town==='龍井鄉');
 const qingshui=counties.flatMap(x=>x.winners||[]).find(x=>x.town==='清水鎮');
 assert.equal(longjing.name,'劉瑞龍');
 assert.equal(longjing.incumbent_at_election,true);
 assert.ok(source.partial_counties.some(x=>x.source_url?.includes('taichung.gov.tw/media/267771/')&&x.winners?.some(w=>w.town==='龍井鄉')));
 for(const k of ['votes','ballot_number','party_recommendation'])assert.equal(longjing[k],null);
 assert.equal(longjing.gender,'男');assert.match(longjing.gender_source_url,/^https:/);assert.match(longjing.gender_corroboration_url,/^https:/);assert.ok(longjing.gender_source_locator);
 assert.equal(qingshui.name,'吳金生');
 assert.equal(qingshui.incumbent_at_election,true);
 assert.ok(qingshui.incumbent_source_url.includes('taichung.gov.tw'));
 assert.deepEqual(source.partial_counties,published.partialTownshipReturns);
});

test('1994 Nantou gazette: 13 winners only, 34 reported candidates, unknown ballots preserved',()=>{
 const rows=source.partial_counties.filter(x=>x.county==='南投縣').flatMap(x=>x.winners||[]).filter(w=>w.returns_evidence_tier==='municipal_gazette_explicitly_citing_contemporary_originals');
 assert.equal(rows.length,13);assert.equal(rows.reduce((n,w)=>n+w.candidate_count_as_printed,0),34);
 const expected=[["南投市","林俊梧",21234,"無黨籍",48999],["埔里鎮","張鴻銘",17604,"無黨籍",43254],["草屯鎮","賴忠政",18584,"無黨籍",47502],["竹山鎮","許文欽",16310,"中國國民黨",31681],["集集鎮","林明溱",5228,"中國國民黨",6920],["名間鄉","李柏松",11603,"中國國民黨",23354],["鹿谷鄉","林民政",6965,"中國國民黨",12165],["中寮鄉","陳耀崇",4869,"中國國民黨",11649],["魚池鄉","謝明謀",3300,"中國國民黨",9685],["國姓鄉","莫健明",5130,"中國國民黨",13008],["水里鄉","沈吉田",10624,"無黨籍",11792],["信義鄉","全文盛",7403,"中國國民黨",8095],["仁愛鄉","沈明德",3624,"中國國民黨",6714]];
 for(const [town,name,votes,party,cast] of expected){const w=rows.find(x=>x.town===town);assert.equal(w.name,name);assert.equal(w.votes,votes);assert.equal(w.party_recommendation,party);assert.equal(w.ballot_number??null,null);assert.equal(w.partial_turnout.ballots_cast,cast);if(["水里鄉","信義鄉"].includes(town)){assert.equal(w.partial_turnout.valid_votes,null);assert.equal(w.partial_turnout.invalid_votes,null);}else{assert.equal(w.partial_turnout.valid_votes+w.partial_turnout.invalid_votes,cast);assert.equal(w.partial_turnout.status,"yearbook_closed_crosschecked");}assert.ok(w.partial_turnout.registered_voters>=votes);assert.match(w.votes_source_sha256,/^[a-f0-9]{64}$/);}
 assert.equal(rows.find(x=>x.town==='竹山鎮').partial_turnout.ballots_cast_as_printed,61681);
 assert.equal(published.contests.filter(x=>x.election_id==='1994-township').length,105);assert.deepEqual(source.partial_counties,published.partialTownshipReturns);
});
