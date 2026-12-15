'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-discovery.js','utf8'),start=source.indexOf('function openArchiveFromNavigation('),end=source.indexOf('\nfunction seedRegion(',start);
assert.ok(start>=0&&end>start);
const open=new Function(source.slice(start,end)+';return openArchiveFromNavigation')();
test('Archive navigation seeds first query but does not overwrite independently chosen filters on reopen',()=>{
 const route={county:'台北市',office:'mayor',electorate:'regional'};
 const calls=[],callback=(...args)=>calls.push(args);
 open(false,callback,route);open(true,callback,{county:'',office:'president'});
 assert.deepEqual(calls,[[route],[]]);
 assert.match(source,/openArchiveFromNavigation\(regionOpened,/);
 assert.match(source,/root\.HistoryDiscovery\.openParty=openParty/);
 assert.match(source,/root\.HistoryDiscovery\.openRegion=openRegion/);
});

test('Inline archive activation seeds region and party only once and preserves independent filters on return',()=>{
 const calls=[],route={county:'台北市',office:'mayor',electorate:'regional'};
 const root={HistoryDiscovery:{},History2022View:{routeSelection:()=>route}};
 const lines=['activateRegion','activateParty'].map(name=>source.split('\n').find(line=>line.startsWith('root.HistoryDiscovery.'+name+'=')));
 assert.ok(lines.every(Boolean));
 new Function('root','calls','let regionOpened=false,partyOpened=false;const seedRegion=(...a)=>{regionOpened=true;calls.push(["region",...a])};const seedParty=(...a)=>{partyOpened=true;calls.push(["party",...a])};'+lines.join('\n'))(root,calls);
 root.HistoryDiscovery.activateRegion();root.HistoryDiscovery.activateParty();
 route.county='高雄市';route.office='president';
 root.HistoryDiscovery.activateRegion();root.HistoryDiscovery.activateParty();
 assert.deepEqual(calls,[['region','台北市',{office:'mayor',ballot:'regional'}],['party','',{office:'mayor',ballot:'regional',county:'台北市'}]]);
});
