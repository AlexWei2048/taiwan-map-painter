'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-by-election-ui.js','utf8');
const model=new Function('n','townRows','candidateRows','partyName',source.slice(source.indexOf(' function requestedYear('),source.indexOf(' const route=()=>ctx'))+';return {requestedYear,restoreArchiveScope,reconcileMapFilters}')(v=>String(v??'').replaceAll('臺','台'),c=>c?.town_results||[],c=>c.candidates||[],p=>p);
const {requestedYear,restoreArchiveScope,reconcileMapFilters}=model;
test('by-election explicitly requested unknown years do not fall back to latest',()=>{
 assert.equal(requestedYear(1997,[2024,2020]),1997);
 assert.equal(requestedYear('1986',[2024]),1986);
 assert.equal(requestedYear(2020,[2024,2020]),2020);
 assert.equal(requestedYear(null,[2024,2020]),2024);
 assert.equal(requestedYear('',[]),null);
});
test('by-election scope restoration preserves a county with no matching archive and identifies missing contests',()=>{
 const ctx={office:'mayor',county:'臺北市',id:'missing',town:'missing',electorate:'all'};
 assert.equal(restoreArchiveScope(ctx,[],'missing'),undefined);
 assert.equal(ctx.county,'台北市');assert.equal(ctx.id,'');assert.equal(ctx.town,'');assert.match(ctx.scopeNotice,/未在所选年份/);
 const c={id:'known',county:'臺中市',electorate:'plains',town_results:[{name:'臺中區'}]};
 const x={office:'council',county:'台北市',id:'known',town:'台中區',electorate:'regional'};
 assert.equal(restoreArchiveScope(x,[c],'known'),c);assert.equal(x.county,'台中市');assert.equal(x.electorate,'plains');assert.equal(x.town,'臺中區');assert.equal(x.scopeNotice,'');
});
test('by-election stale candidate and party filters cannot survive a changed scope',()=>{
 const c={candidates:[{name:'甲',party:'A'},{name:'乙',party:'B'}]};
 const x={metric:'share',party:'Z',candidate:'丙'};reconcileMapFilters(x,c,[c]);assert.deepEqual(x,{metric:'share',party:'',candidate:''});
 x.party='A';x.candidate='乙';reconcileMapFilters(x,c,[c]);assert.equal(x.party,'A');assert.equal(x.candidate,'');
 x.party='';x.candidate='乙';reconcileMapFilters(x,c,[c]);assert.equal(x.candidate,'乙');
 reconcileMapFilters(x,null,[c]);assert.equal(x.candidate,'');
 x.metric='party';x.party='A';x.candidate='甲';reconcileMapFilters(x,c,[c]);assert.equal(x.party,'');assert.equal(x.candidate,'');
});
