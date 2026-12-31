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
 ],
 [
  "莊乾槿",
  "庄乾槿"
 ],
 // CEC 2024 final candidate announcement No. 1123150624, p.6,
 // plains ballot 8: the official personal glyph is 幹.
 ["米甘幹．理佛克","米甘幹．理佛克"],
 // 2022 Nantou Renai ballot 2: CEC official candidate list PDF p.56.
 ["塔斯竹幹．武浪 Tascukan．Wran","塔斯竹幹．武浪 Tascukan．Wran"]
];
const aliases={"塔斯竹干．武浪 Tascukan．Wran":"塔斯竹幹．武浪 Tascukan．Wran","吕老干":"吕老乾","林碧干":"林碧乾","郑干龙":"郑乾龙"};
// Independently observed in the national mayor/township precomputed summary archives.
const cachedAliases={"魏耀干":"魏耀乾","王干发":"王乾发","陈明干":"陈明乾","江瑞干":"江瑞乾","李干龙":"李乾龙","吕学干":"吕学乾","陈祥干":"陈祥乾","詹益干":"詹益乾","邱家干":"邱家乾","彭宗干":"彭宗乾","曹干舜":"曹乾舜"};
const spellings=new Map(pairs.flatMap(([original,display])=>[[original,display],[display,display]]));
for(const [name,display] of Object.entries({...aliases,...cachedAliases}))spellings.set(name,display);
// Restrict exceptions to documented names rather than globally changing characters.
const pattern=new RegExp('('+[...spellings.keys()].sort((a,b)=>b.length-a.length).join('|')+')','g');
function convert(value,rawConvert){return String(value??'').split(pattern).map(part=>spellings.get(part)??rawConvert(part)).join('')}
const correct=value=>String(value??'').split(pattern).map(part=>spellings.get(part)??part).join('');
const api={convert,correct,pairs,aliases,cachedAliases};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CandidateNameNormalization=api;
})(typeof window==='undefined'?{}:window);
