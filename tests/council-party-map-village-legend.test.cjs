const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const history=read('history-2022.js'),village=read('history-villages.js'),core=require('../history-village-core.js');
for(const [name,src] of [['history-2022.js',history],['history-villages.js',village],['history-loader.js',read('history-loader.js')]])new vm.Script(src,{filename:name});
const rows=[{party:'甲党',name:'甲一',votes:35,id:'1',number:1,electorate:'regional'},{party:'甲党',name:'甲二',votes:30,id:'2',number:2,electorate:'regional'},{party:'乙党',name:'乙一',votes:50,id:'3',number:3,electorate:'regional'}];
const unit={statistics:{registered_voters:120,valid_votes:115,ballots_cast:115,invalid_votes:0},votes:rows.map(x=>[x.id,x.votes])};
const town=history.slice(history.indexOf(' function aggregateMapPartyVotes('),history.indexOf(' function splitFeatureKey('));
const pre=`let unmatchedDistricts,lastResult;const kind='council',legislativeMode=false,presidentialMode=false,candidateScope='top',selectedCandidate='';const councilTownView=()=>true,legislativeTownView=()=>false,allCouncil=()=>false,allLegislative=()=>false,areaLeading=()=>true,ensureHistoryGeometry=()=>{},recordsInView=()=>rows,areaKey=()=>'town',voteMetric=()=>false,county='',townshipCountySummary=()=>false,regionalCountySummary=()=>false;const historicalVoteRange=()=>({min:0,max:100});const HistoryCore=requireCore;`;
const villageResults=village.slice(village.indexOf('let singleRegionalContest=false;'),village.indexOf('function download('));
const villagePre=`const loaded={d:{office:'council'},candidates:new Map(rows.map(c=>[c.id,c]))};let state={metric,basis:'party',candidate:'',party:''};const filtered=()=>[unit];`;
for(const [metric,party,votes] of [['party','甲党',65],['candidate','乙党',50]]){
 const t=new Function('rows','metric','requireCore',pre+town+";return analyze().regions.get('town').top")(rows,metric,require('../history-core.js'));
 const v=new Function('rows','unit','C','metric',villagePre+villageResults+';return results()[0].chosen')(rows,unit,core,metric);
 assert.equal(t.party,party);assert.equal(t.votes,votes);assert.equal(v.party,party);assert.equal(v.votes,votes);
}
assert.match(history,/metrics.push\(\['candidate','最高票候选人所属政党'\]\)/);
assert.match(village,/\['candidate','最高票候选人所属政党'\]/);
assert.match(village,/HistoryCore\.voteLegendComposition/);
assert.match(village,/village-legend-logo/);
console.log('Council dual map modes and village legend contracts passed');
