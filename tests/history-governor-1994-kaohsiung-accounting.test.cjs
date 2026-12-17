'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const governor=require('../history-governor.js');
const folder='sources/history-expansion/research/1994-kaohsiung-governor-official/';
const json=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
const read=file=>fs.readFileSync(path.join(__dirname,'..',file));
const fields=['issued_not_cast','issued_ballots','unused_ballots'];
const sha='b2c6a2435251c864711ae9dea2f582bc67838e66313c90c3e814c2209e35369f';
test('1994 former Kaohsiung County official three ballot controls, not turnout',async()=>{
 const data=json('assets/history-governor-1994.json');
 const receipt=json('reports/research-handoffs/20261218-governor94-kaohsiung-accounting.json');
 assert.deepEqual(governor.validate(data),[]);
 const served=await governor.load(1994,async url=>{
  assert.match(url,/assets\/history-governor-1994[.]json/);
  return {ok:true,json:async()=>data};
 });
 assert.equal(served,data);
 assert.equal(crypto.createHash('sha256').update(read(folder+'original-governor-kaohsiung.pdf')).digest('hex'),sha);
 const p=receipt.rows;
 const c=served.countyProfiles.filter(x=>x.county==='高雄县');
 const t=served.townProfiles.filter(x=>x.county==='高雄县');
 assert.deepEqual([c.length,t.length,p.length,receipt.submittedFields,receipt.originalPrintedRatesImported],[1,27,28,84,0]);
 assert.equal(new Set(p.map(r=>r.town)).size,28);
 const csv=read(folder+'governor-town-returns.csv').toString('utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
 assert.equal(csv.length,28);
 const totals=[0,0,0];
 for(let j=0;j<p.length;j++){
  const r=p[j],actual=r.level==='county'?c[0]:t.find(x=>x.town===r.town);
  const arr=fields.map(k=>actual[k]);const source=actual.ballot_accounting_source;
  assert.deepEqual(arr,[+csv[j][10],+csv[j][11],+csv[j][12]]);
  assert.deepEqual(arr,fields.map(k=>r.fields[k]));
  assert.ok(arr.every(x=>Number.isSafeInteger(x)&&x>=0));
  assert.equal(actual.ballots_cast+arr[0],arr[1]);assert.equal(arr[1]+arr[2],actual.registered_voters);
  assert.deepEqual([source.sha256,source.row_label,source.pdf_page,source.printed_page],[sha,csv[j][1],r.sourcePage,+csv[j][0]]);
  if(r.level==='town')arr.forEach((x,i)=>totals[i]+=x);
 }
 assert.deepEqual(totals,fields.map(k=>c[0][k]));
 const ty=t.find(x=>x.ballot_accounting_source.row_label==='桃源鄉');
 assert.deepEqual([ty.ballots_cast,ty.issued_ballots,ty.issued_not_cast,ty.unused_ballots],[1828,1831,3,1066]);
 assert.equal(p.find(r=>r.label==='桃源鄉').castRateControl,'63.10');
 assert.equal(p.find(r=>r.label==='桃源鄉').printedIssuedRate,'63.20');
});
