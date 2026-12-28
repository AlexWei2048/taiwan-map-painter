const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('../history-jianshi-recount.js');
const s=C.adjudicate(require('../assets/history-local-1998.json'));
const source=fs.readFileSync(path.join(__dirname,'../history-2022.js'),'utf8');
const contestId='1998-township:新竹县:regional:尖石乡';
const cut=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const body=cut('function localContest(f,district){','function localResultYear(');
const analyze=cut('function analyze(){','function splitFeatureKey(');
test('map dialog resolves exact adjudicated township even when regular snapshot has no cycle or partial coverage',()=>{
 const context={snapshotData:s,councilTownView:()=>false,partialTownship:()=>false,presidentialMode:false,legislativeMode:false,kind:'township',localYear:1998};
 vm.runInNewContext(body+';this.select=localContest;',context);
 const c=context.select({county:'新竹县',name:'尖石乡'},null);
 a.equal(c.contest_id,contestId);
 a.equal(C.verified(s,{year:1998,level:'town',contestId:c.contest_id}).rows[1].judicial,931);
 a.equal(C.verified(s,{year:1998,level:'town',contestId:c.contest_id}).rows[1].initial,935);
 a.equal(context.select({county:'新竹县',name:'关西镇'},null),null);
 context.localYear=2002;a.equal(context.select({county:'新竹县',name:'尖石乡'},null),null);
});
test('map analysis, result table and exported shares omit the unpublished final denominator, leaving normal rates unchanged',()=>{
 const rows=s.rows.filter(r=>r.type==='township'&&r.county==='新竹县'&&r.level==='town'&&['尖石乡','关西镇'].includes(r.town)).map(r=>({...r}));
 const context={rows,recordsInView:()=>rows,exportPanelFilter:'',unmatchedDistricts:null,legislativeMode:false,presidentialMode:false,kind:'township',areaKey:r=>r.town,councilTownView:()=>false,allLegislative:()=>false,areaLeading:()=>false,voteMetric:()=>false,metric:'party',candidateScope:'top',HistoryCore:{voteLeaders:ranked=>ranked.slice(0,1)},historicalVoteRange:()=>({min:0,max:100}),lastResult:null,legislativeTownView:()=>false,townshipCountySummary:()=>false,allCouncil:()=>false,county:'新竹县',oldRegionalCountyVote:()=>false};
 vm.runInNewContext(analyze+';this.result=analyze();',context);
 const r=context.result;
 a.equal(r.regions.get('尖石乡').judicialResultPending,true);
 a.equal(r.regions.get('尖石乡').votes,null);
 a.equal(r.regions.get('尖石乡').share,null);
 const js=r.rows.filter(x=>x.town==='尖石乡').sort((x,y)=>x.number-y.number);
 a.deepEqual(js.map(x=>[x.votes,x._share,x.elected]),[[1422,null,false],[931,null,null],[1423,null,null]]);
 const other=r.rows.filter(x=>x.town==='关西镇');
 a.ok(other.length);
 const total=other.reduce((x,y)=>x+y.votes,0);
 for(const x of other)a.equal(x._share,x.votes/total*100);
});

test('aggregate map legend refuses to compute a rate from a scope containing the partial recount',()=>{
 const lines=source.slice(source.indexOf('function legendShare(result,entry){'));
 const fn=lines.slice(0,lines.indexOf('\n }')+3);
 const context={HistoryCore:{resultLegendShare:()=> '63.00%'},allLegislative:()=>false};
 vm.runInNewContext(fn+';this.legend=legendShare;',context);
 const row={judicial_result_pending:true,tally_basis:'judicial_final_partial'};
 a.equal(context.legend({rows:[row]},{}),'得票率暂无资料');
 a.equal(context.legend({rows:[{votes:200}]},{}),'63.00%');
 a.match(source,/const voteSegments=!result\.rows\.some\(r=>r\.judicial_result_pending===true&&r\.tally_basis==='judicial_final_partial'\)/);
});
