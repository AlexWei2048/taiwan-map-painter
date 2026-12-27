'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const snapshot=require('../assets/history-local-1994.json');
function render(county='',townFocus='',dialog=false,input=snapshot){
 const elements=new Map();
 function element(tag=''){return {tag,children:[],textContent:'',open:false,hidden:false,append(...children){this.children.push(...children)},after(child){elements.set(child.id,child)},replaceChildren(){this.children=[];this.textContent=''},createTHead(){const e=element('thead');this.append(e);return e},createTBody(){const e=element('tbody');this.append(e);return e},insertRow(){const e=element('tr');this.append(e);return e},insertCell(){const e=element('td');this.append(e);return e}}}
 elements.set('historySummary',element('div'));elements.set('historyDialogMessage',element('p'));
 const code=fs.readFileSync(require.resolve('../history-2022.js'),'utf8');
 const start=code.indexOf(' function partialTownshipScope('),end=code.indexOf(' // Reuse option DOM nodes',start);
 assert.ok(start>=0&&end>start,'extract the actual runtime helpers');
 const ctx={snapshotData:input,county,townFocus,dialog,norm:x=>x,normCandidate:x=>x,partialTownship:()=>true,assembly1996Mode:()=>false,provinceMode:()=>false,el:id=>elements.get(id),document:{createElement:element}};
 const helpers=['createHistoryElement','incumbentLabel','appendIncumbentTag'].map(name=>{
  const from=code.indexOf(' function '+name+'('),to=code.indexOf('\n function ',from+1);
  assert.ok(from>=0&&to>from, name);return code.slice(from,to);
 });
 vm.runInNewContext(helpers.join('\n')+'\n'+code.slice(start,end)+'\nrenderPartialTownshipReturns(county,townFocus,dialog);',ctx);
 const node=elements.get(dialog?'historyPartialTownshipDialog':'historyPartialTownshipReturns');
 const text=e=>typeof e==='string'?e:[e.textContent,...e.children.map(text)].join('\n');
 const walk=(e,tag)=>typeof e==='string'?[]:[...(e.tag===tag?[e]:[]),...e.children.flatMap(c=>walk(c,tag))];
 return {text:text(node),open:node.open,hidden:node.hidden,rows:walk(node,'tr').map(r=>walk(r,'td').map(c=>[c.textContent,...c.children.map(x=>typeof x==='string'?x:x.textContent)].join(''))).filter(r=>r.length),links:walk(node,'a').map(a=>a.href),badges:walk(node,'span').filter(x=>x.className==='incumbent-tag').map(x=>x.textContent),unknownCells:walk(node,'td').filter(x=>x.title==='现任资料缺失').length};
}
test('1994 supplement renders every archive variant and labels unverified leads honestly',()=>{
 const {text}=render();
 assert.match(text,/待核名单线索，尚未确认为当届当选人/);
 assert.match(text,/黃國光/);
 for(const value of ['麥寮鄉','太麻里鄉','金峰鄉','21,012','6,679','1,383'])assert.ok(text.includes(value),value);
});
test('county filtering keeps turnout profiles and winner votes in their own county',()=>{
 const {text,rows}=render('臺東縣');assert.ok(rows.some(r=>r.includes('蘇忠春')&&r.includes('1,383')),'retain the actual winner vote in the same candidate row');assert.match(text,/太麻里鄉/);assert.doesNotMatch(text,/麥寮鄉|黃國光/);
});

test('supplement-only Taichung county shows the new candidates without another county archive',()=>{
 const {text}=render('臺中縣');
 for(const name of ['余振瑩','洪皇琳','謝扶憲'])assert.ok(text.includes(name),name);
 assert.doesNotMatch(text,/麥寮鄉|太麻里鄉|黃國光/);
});
test('1994 Qigu official township profile displays four stats while winner-only record remains separate',()=>{
 const {text,rows,links,open,hidden,badges,unknownCells}=render('臺南縣');
 assert.ok(badges.length>0&&badges.every(v=>v==='现任'),'existing visual incumbent badge');
 assert.ok(unknownCells>0,'unknown incumbency remains explicitly titled');
 assert.equal(open,true);assert.equal(hidden,false);
 assert.deepEqual(rows.find(r=>r[0]==='七股鄉'&&r.includes('當選'))||rows.find(r=>r[0]==='七股鄉'&&r.includes('当选')),['七股鄉','—','陳啟明','男','','—','—','当选']);
 assert.deepEqual(rows.find(r=>r[0]==='七股鄉'&&r.includes('19,927')),['七股鄉','19,927','16,494','16,271','223','82.77%','3','3','0','陳啟明']);
 assert.ok(links.some(l=>l.includes('w3fs.tainan.gov.tw')&&l.endsWith('#page=57')));
 for(const v of ['七股鄉','陳啟明','19,927','16,494','16,271','223'])assert.ok(text.includes(v),v);
 const source=require('../sources/history-1994-township.json'),queue=require('../reports/1994-township-backfill-queue.json');
 assert.deepEqual(source.partial_counties,snapshot.partialTownshipReturns);
 const t=queue.tasks.find(x=>x.county==='臺南縣'&&x.town==='七股鄉');
 const records=t.partial_archive_indices.map(i=>source.partial_counties[i]);
 const profile=records.flatMap(x=>x.profiles||[]).find(x=>x.town==='七股鄉');
 assert.deepEqual([profile.registered_voters,profile.ballots_cast,profile.valid_votes,profile.invalid_votes],[19927,16494,16271,223]);
 assert.equal(profile.valid_votes+profile.invalid_votes,profile.ballots_cast);
 assert.equal(profile.male_candidates,3);
 const winner=records.flatMap(x=>x.winners||[]).find(x=>x.town==='七股鄉');
 assert.equal(winner.votes,null);
 assert.equal(winner.ballot_number,null);
 assert.equal(winner.party_recommendation,null);
 assert.equal(t.status,'missing_complete_candidate_returns');
 assert.ok(t.known.includes('complete_turnout_profile'));
 assert.equal(queue.missing_complete_candidate_returns,214);
});

test('encoded national scope and dialog render only selected Qigu evidence',()=>{
 const a=render('臺南縣','七股鄉'),b=render('',JSON.stringify(['臺南縣','七股鄉']),true);
 assert.deepEqual(a.rows,b.rows);assert.equal(b.open,true);
 assert.equal(a.rows.length,2);assert.ok(a.rows.every(r=>r[0]==='七股鄉'));
 assert.doesNotMatch(a.text,/仁德鄉|全縣合計/);
});
test('mixed Hualien archive retains both candidate and profile evidence',()=>{
 const {rows}=render('花蓮縣');
 assert.ok(rows.some(r=>r[0]==='光復鄉'&&r.includes('陳文光')));
 assert.ok(rows.some(r=>r[0]==='花蓮市'&&r.includes('68,793')));
});
test('nationwide supplemental panel is accessible and initially collapsed, with all county records intact',()=>{
 const {open,hidden,rows}=render();
 assert.equal(open,false);assert.equal(hidden,false);
 assert.ok(rows.length>200);
 assert.ok(rows.some(r=>r[0]==='七股鄉'&&r.includes('19,927')));
});


test('Pingtung 33 original statistics and four sole-candidate vote values render with concise derived-source markers',()=>{
 const county=render('屏東縣');
 assert.equal(county.rows.filter(r=>r.length===10).length,33);
 assert.equal(county.rows.filter(r=>r.length===8).length,33);
 assert.equal(county.open,true);assert.equal(county.hidden,false);
 for(const [town,name,votes] of [['霧臺鄉','柯啟川','1,632'],['瑪家鄉','馮寶成','2,819'],['春日鄉','李清標','2,361'],['獅子鄉','簡東明','2,066']]){
  const row=county.rows.find(r=>r[0]===town&&r[2]===name);
  assert.equal(row[1],'—');assert.equal(row[5],'—');assert.equal(row[6],votes+'推');assert.equal(row[7],'当选');
 }
 assert.equal(county.rows.filter(r=>r.length===8&&r[6]==='—').length,29);
 assert.equal(county.links.filter(url=>url.includes('00000117.pdf')).length,5);
 const focus=render('',JSON.stringify(['屏東縣','霧臺鄉']),true);
 assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='霧臺鄉'));
 assert.deepEqual(focus.rows.find(r=>r.length===10),['霧臺鄉','2,196','1,779','1,632','147','81.01%','1','1','0','柯啟川']);
});


test('Tainan newly sourced 30 township profiles display without duplicated Qigu or false full results',()=>{
 const county=render('臺南縣');
 const profiles=county.rows.filter(r=>r.length===10);
 assert.equal(profiles.length,31);assert.equal(new Set(profiles.map(r=>r[0])).size,31);
 assert.deepEqual(profiles.find(r=>r[0]==='新營市'),['新營市','47,942','37,050','36,256','794','77.28%','3','3','0','黃金鏞']);
 assert.deepEqual(profiles.find(r=>r[0]==='永康市'),['永康市','94,808','73,054','70,353','2,701','77.05%','4','4','0','曾文錡']);
 assert.equal(profiles.filter(r=>r[0]==='七股鄉').length,1);
 assert.ok(county.rows.some(r=>r.includes('鄭天德')&&r[3]==='男'&&r[6]==='—'));
 assert.ok(county.rows.some(r=>r.includes('曾中山')&&r[3]==='—'&&r[6]==='—'));
 assert.ok(county.links.some(l=>l.includes('00000145.pdf')));assert.ok(county.links.some(l=>l.includes('00000147.pdf')));
 const focus=render('',JSON.stringify(['臺南縣','永康市']),true);
 assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='永康市'));
});


test('Taichung new partial profiles and Shinshe and Dongshi sole-candidate source markers',()=>{
 const county=render('臺中縣');const rows=county.rows.filter(r=>r.length===10);assert.equal(rows.length,21);assert.equal(new Set(rows.map(r=>r[0])).size,21);
 assert.ok(county.rows.some(r=>r[0]==='新社鄉'&&r.includes('陳萬通')&&r[1]==='—'&&r[5]==='—'&&r[6]==='13,477推'));
 const dongshi=county.rows.find(r=>r[0]==='東勢鎮'&&r.includes('楊明諭')&&r.length===8);assert.deepEqual(dongshi,['東勢鎮','—','楊明諭','男','现任','—','28,968推','当选']);const witness=snapshot.partialTownshipReturns.flatMap(x=>x.winners||[]).find(w=>w.town==='東勢鎮'&&w.name==='楊明諭');assert.ok(county.links.includes(witness.votes_source_url));
 assert.ok(county.rows.some(r=>r[0]==='清水鎮'&&r.includes('吳金生')&&r[6]==='22,567'));
 assert.ok(county.links.some(l=>l.includes('00000159.pdf')));
 const focus=render('',JSON.stringify(['臺中縣','新社鄉']),true);assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='新社鄉'));
});

test('Chiayi profiles retain 18 scopes, two exact sole-candidate vote markers and unknown other votes',()=>{
 const county=render('嘉義縣');const rows=county.rows.filter(r=>r.length===10);assert.equal(rows.length,18);assert.equal(new Set(rows.map(r=>r[0])).size,18);
 assert.deepEqual(rows.find(r=>r[0]==='太保市'),['太保市','18,814','15,976','15,710','266','84.92%','2','2','0','盧嘉竹']);
 assert.ok(county.rows.some(r=>r[0]==='竹崎鄉'&&r.includes('游吉森')&&r[1]==='—'&&r[3]==='男'&&r[5]==='—'&&r[6]==='20,396推'));
 assert.ok(county.rows.some(r=>r[0]==='番路鄉'&&r.includes('游泰山')&&r[6]==='5,578推'));
 assert.ok(county.rows.some(r=>r[0]==='義竹鄉'&&r.includes('陳翁蘭英')&&r[6]==='—'));
 assert.ok(county.links.some(l=>l.includes('00000119.pdf')));
 const focus=render('',JSON.stringify(['嘉義縣','竹崎鄉']),true);assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='竹崎鄉'));
});

test('Taoyuan 11 added profiles leave two existing exact scopes intact and display two sole-candidate vote markers',()=>{
 const county=render('桃園縣');const rows=county.rows.filter(r=>r.length>=10&&r[0]!=='全縣合計');assert.equal(rows.length,13);assert.equal(new Set(rows.map(r=>r[0])).size,13);assert.equal(rows.filter(r=>r.length===10).length,11);assert.deepEqual(rows.find(r=>r[0]==='蘆竹鄉'),['蘆竹鄉','61,718','39,776','38,308','1,468','64.45%','2','2','0','曾文敬','曾文敬']);assert.deepEqual(rows.find(r=>r[0]==='龜山鄉'),['龜山鄉','53,373','38,228','37,261','967','71.62%','2','1','1','曾忠義','曾忠義']);
 assert.deepEqual(rows.find(r=>r[0]==='大園鄉'),['大園鄉','86,986','59,880','52,168','7,712','68.84%','1','1','0','劉春生']);
 assert.ok(county.rows.some(r=>r[0]==='大園鄉'&&r.includes('劉春生')&&r[6]==='52,168推'));
 assert.ok(county.rows.some(r=>r[0]==='平鎮市'&&r.includes('莊玉光')&&r[6]==='58,536推'));
 assert.ok(county.rows.some(r=>r[0]==='中壢市'&&r.includes('方力脩')&&r[6]==='49,096'));
 assert.ok(county.links.some(l=>l.includes('00000138.pdf')));
 const focus=render('',JSON.stringify(['桃園縣','平鎮市']),true);assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='平鎮市'));
});
test('Taitung eight new profiles and Green Island sole vote display without duplicate earlier profiles',()=>{
 const county=render('臺東縣');const rows=county.rows.filter(r=>r.length>=7&&/^\d+\.\d+%$/.test(r[5]));assert.equal(rows.length,14);assert.equal(new Set(rows.map(r=>r[0])).size,14);assert.deepEqual(rows.find(r=>r[0]==='太麻里鄉'),['太麻里鄉','9,852','6,679','6,556','123','67.79%','2']);assert.deepEqual(rows.find(r=>r[0]==='關山鎮'),['關山鎮','8,044','4,978','4,889','89','61.88%','2','2','0','許瑞貴']);
 assert.deepEqual(rows.find(r=>r[0]==='綠島鄉'),['綠島鄉','1,870','945','914','31','50.53%','1','1','0','陳進文']);
 assert.ok(county.rows.some(r=>r[0]==='綠島鄉'&&r.includes('陳進文')&&r[6]==='914推'));
 assert.ok(county.rows.some(r=>r[0]==='成功鎮'&&r.includes('侯武成')&&r[6]==='—'));
 assert.ok(county.rows.some(r=>r[0]==='金峰鄉'&&r.includes('蘇忠春')&&r[6]==='1,383'));
 assert.ok(county.links.some(l=>l.includes('00000119.pdf')));
 const focus=render('',JSON.stringify(['臺東縣','綠島鄉']),true);assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='綠島鄉'));
});

test('Yunlin now renders all eighteen pending township profiles, exact Dapi/Yuanchang stats and Mailliao metadata without inventing candidate votes',()=>{
 const county=render('雲林縣');const rows=county.rows.filter(r=>r.length>=7&&/^\d+\.\d+%$/.test(r[5]));assert.equal(rows.length,18);assert.equal(new Set(rows.map(r=>r[0])).size,18);
 assert.deepEqual(rows.find(r=>r[0]==='大埤鄉'),['大埤鄉','16,574','12,498','12,308','190','75.41%','2','2','0','易信助']);
 assert.deepEqual(rows.find(r=>r[0]==='元長鄉'),['元長鄉','23,906','16,786','16,509','277','70.22%','2','2','0','李文勝']);
 assert.deepEqual(rows.find(r=>r[0]==='麥寮鄉'),['麥寮鄉','21,012','18,178','17,834','344','86.51%','4','4','0','許茂雄']);
 assert.ok(county.rows.some(r=>r[0]==='大埤鄉'&&r.includes('易信助')&&r[6]==='—'));
 assert.ok(county.rows.some(r=>r[0]==='元長鄉'&&r.includes('李文勝')&&r[6]==='—'));
 assert.ok(county.links.some(l=>l.includes('00000115.pdf')));
 const focus=render('',JSON.stringify(['雲林縣','元長鄉']),true);assert.equal(focus.rows.length,2);assert.ok(focus.rows.every(r=>r[0]==='元長鄉'));
});

test('county total rows render all five archived candidate counts and sex totals without promoting township totals',()=>{
 const expected={
  '桃園縣':['891,365','646,373','612,280','34,093','72.51%','29','28','1'],
  '臺中縣':['827,426','667,208','644,150','23,058','80.64%','53','49','4'],
  '苗栗縣':['363,697','295,196','284,990','10,206','81.17%','44','41','3'],
  '彰化縣':['804,094','643,674','614,539','29,135','80.05%','55','53','2'],
  '臺南縣':['703,292','564,270','552,266','12,004','80.23%','86','84','2']
 };
 for(const [county,values] of Object.entries(expected)){
  const a=render(county),b=render(county,'',true);
  assert.deepEqual(a.rows.filter(r=>r[0]==='全縣合計'),[['全縣合計',...values]],county);
  assert.deepEqual(b.rows.filter(r=>r[0]==='全縣合計'),[['全縣合計',...values]],county);
 }
 const p=render('澎湖縣').rows.filter(r=>r[0]==='全縣合計');
 assert.deepEqual(p,[['全縣合計','64,068','46,170','44,187','1,983','72.06%','14']]);
 assert.ok(!render('臺南縣','永康市').rows.some(r=>r[0]==='全縣合計'));
});
test('county summary fallback never overrides explicit fields or leaks to an ordinary township',()=>{
 const county='苗栗縣',summary={candidate_count:44,male_candidates:41,female_candidates:3};
 const record=(scope,town,fields)=>({county,election_date:'1994-01-29',summary_scope:scope,county_summary:summary,profiles:[{town,registered_voters:100,ballots_cast:80,valid_votes:75,invalid_votes:5,...fields}]});
 const input={partialTownshipReturns:[record('county','全縣合計',{candidate_count:45,male_candidates:42,female_candidates:3}),record('town','苗栗市',{candidate_count:2}),record('county','苗栗市',{})]};
 const rows=render(county,'',false,input).rows;
 assert.deepEqual(rows[0],['全縣合計','100','80','75','5','80.00%','45','42','3']);
 assert.deepEqual(rows[1],['苗栗市','100','80','75','5','80.00%','2']);
 assert.deepEqual(rows[2],['苗栗市','100','80','75','5','80.00%']);
});
