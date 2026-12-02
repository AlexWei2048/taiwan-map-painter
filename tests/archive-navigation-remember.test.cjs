'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-discovery.js','utf8'),start=source.indexOf('function openArchiveFromNavigation('),end=source.indexOf('function openRegion(',start);
assert.ok(start>=0&&end>start);
const open=new Function(source.slice(start,end)+';return openArchiveFromNavigation')();
test('Archive navigation seeds first query but does not overwrite independently chosen filters on reopen',()=>{
 const route={county:'台北市',office:'mayor',electorate:'regional'};
 const calls=[],callback=(...args)=>calls.push(args);
 open(false,callback,route);open(true,callback,{county:'',office:'president'});
 assert.deepEqual(calls,[[route],[]]);
 assert.match(source,/openArchiveFromNavigation\(partyOpened,/);
 assert.match(source,/openArchiveFromNavigation\(regionOpened,/);
 assert.match(source,/root\.HistoryDiscovery\.openParty=openParty/);
 assert.match(source,/root\.HistoryDiscovery\.openRegion=openRegion/);
});
