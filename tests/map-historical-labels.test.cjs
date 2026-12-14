'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('app.js','utf8');
const overview=source.slice(source.indexOf('function overviewCountyLabelFeatures('),source.indexOf('function drawLabels('));
const make=new Function('History2022View','data',overview+';return overviewCountyLabelFeatures');
test('historical overviews label election-era counties instead of modern county names',()=>{
 const old=[{id:'old',name:'台北县',county:'台北县'}],modern=[{id:'new',name:'新北市',county:'新北市'}];
 assert.equal(make({active:()=>true,historicalCountyFeatures:()=>old},{counties:modern})([])[0],old[0]);
 assert.equal(make({active:()=>false},{counties:modern})([])[0],modern[0]);
 const fallback=make({active:()=>true,historicalCountyFeatures:()=>[]},{counties:modern});
 assert.equal(fallback([]).length,0);
 assert.equal(fallback(old)[0],old[0]);
});
test('fixed offshore names reserve space before ordinary polygon labels',()=>{
 const layout=source.slice(source.indexOf('function labelLayout('),source.indexOf('// Highlight the exact corresponding polygon'));
 const run=new Function(`const state={legend:{show:false},level:'towns'},sceneSpec=()=>({width:1200}),contentArea=()=>({left:0,right:1200,top:0,bottom:900}),OFFSHORE_COUNTIES=new Set(),shownLabel=f=>f.name,mapFeatureLabel=shownLabel,belowIslandTown=f=>f.island,belowIslandTownLabel=()=>({rect:[10,10,40,30],x:25,y:20,font:15}),leaderOverlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1],townInsideLabelFit=(f,t,w,h,used)=>used.length?{rect:[50,50,90,70],x:70,y:60}:{rect:[10,10,40,30],x:25,y:20},mapOutsideLabelColumns=()=>[],offshoreTownMap=()=>false,exportNumberRows=null,mapNumberRows=[];`+layout+`;return labelLayout([{id:'large',name:'大区',box:[0,0,100,100]},{id:'island',name:'兰屿乡',island:true,box:[0,0,10,10]}],{area:contentArea()},15)`)();
 assert.equal(run[0].f.id,'island');assert.equal(run[1].x,70);assert.equal(run[1].y,60);
});
