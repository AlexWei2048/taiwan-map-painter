/* Personal names from the archived local and legislative election records. */
(function(root){
'use strict';
const pairs=[
 [
  "蕭文乾",
  "萧文乾"
 ],
 [
  "王詩乾",
  "王诗乾"
 ],
 [
  "黃宣乾",
  "黄宣乾"
 ],
 [
  "張乾德",
  "张乾德"
 ],
 [
  "洪乾聰",
  "洪乾聪"
 ],
 [
  "陳明乾",
  "陈明乾"
 ],
 [
  "王乾發",
  "王乾发"
 ],
 [
  "蘇孟乾",
  "苏孟乾"
 ],
 [
  "李乾龍",
  "李乾龙"
 ],
 [
  "呂學乾",
  "吕学乾"
 ],
 [
  "陳祥乾",
  "陈祥乾"
 ],
 [
  "鄭乾龍",
  "郑乾龙"
 ],
 [
  "呂老乾",
  "吕老乾"
 ],
 [
  "魏耀乾",
  "魏耀乾"
 ],
 [
  "陳民乾",
  "陈民乾"
 ],
 [
  "江瑞乾",
  "江瑞乾"
 ],
 [
  "林登乾",
  "林登乾"
 ],
 [
  "邱家乾",
  "邱家乾"
 ],
 [
  "詹益乾",
  "詹益乾"
 ],
 [
  "曹乾舜",
  "曹乾舜"
 ],
 [
  "彭宗乾",
  "彭宗乾"
 ],
 [
  "林碧乾",
  "林碧乾"
 ],
 [
  "王乾明",
  "王乾明"
 ]
];
const aliases={"吕老干":"吕老乾","林碧干":"林碧乾","郑干龙":"郑乾龙"};
const spellings=new Map(pairs.flatMap(([original,display])=>[[original,display],[display,display]]));
for(const [name,display] of Object.entries(aliases))spellings.set(name,display);
// Restrict exceptions to documented names rather than globally changing characters.
const pattern=new RegExp('('+[...spellings.keys()].sort((a,b)=>b.length-a.length).join('|')+')','g');
function convert(value,rawConvert){return String(value??'').split(pattern).map(part=>spellings.get(part)??rawConvert(part)).join('')}
const api={convert,pairs,aliases};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CandidateNameNormalization=api;
})(typeof window==='undefined'?{}:window);
