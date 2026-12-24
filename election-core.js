/* Pure calculation helpers: no network, DOM or stored personal data. */
(function(root){
 'use strict';
 const blank=v=>v===null||v===undefined||String(v).trim()==='';
 function number(v,percent=false){
  if(blank(v))return null;
  const s=String(v).trim().replace(/,/g,'').replace(percent?/%$/:/^$/,'');
  if(!/^\d+(?:\.\d+)?$/.test(s))throw Error('数值必须为非负数字');
  const n=Number(s);if(!Number.isFinite(n)||n<0||(percent&&n>100))throw Error(percent?'得票率应在 0%—100% 之间':'得票数必须为非负数字');
  if(!percent&&!Number.isSafeInteger(n))throw Error('得票数必须为安全范围内的整数');return n;
 }
 function validate(record){
  const rows=(record?.rows||[]).filter(r=>!blank(r.name)||!blank(r.votes)||!blank(r.share)).map(r=>({name:String(r.name||'').trim(),partyId:String(r.partyId||''),votes:number(r.votes),share:number(r.share,true)}));
  const total=number(record?.totalVotes);
  if(rows.some(r=>r.name.length>80))throw Error('候选人姓名不能超过80个字符');
  if(rows.length>1000)throw Error('单一区域最多录入 1000 条记录');
  if(rows.some(r=>!r.partyId))throw Error('请为每条记录选择政党或颜色类别');
  if(rows.some(r=>r.votes===null&&r.share===null))throw Error('每条记录至少填写得票数或得票率');
  const allVotes=rows.length>0&&rows.every(r=>r.votes!==null),allShares=rows.length>0&&rows.every(r=>r.share!==null);
  if(rows.length&&!allVotes&&!allShares)throw Error('请为所有记录填写同一种指标：全部得票数，或全部得票率');
  const sum=rows.reduce((n,r)=>n+(r.votes||0),0),sumShare=rows.reduce((n,r)=>n+(r.share||0),0);
  if(allVotes&&!Number.isSafeInteger(sum))throw Error('得票合计超出安全数值范围');
  if(allVotes&&total!==null&&sum>total)throw Error('已录入得票合计不能超过有效票总数');
  if(allShares&&sumShare>100.1)throw Error('各记录得票率合计不能超过 100%');
  const denominator=total===null?sum:total;
  if(allVotes&&denominator>0)for(const r of rows){const share=r.votes/denominator*100;if(r.share!==null&&Math.abs(r.share-share)>.11)throw Error('得票率与得票数不一致，请检查有效票总数，或只填写一种指标');r.share=share;}
  return {rows,totalVotes:total,allVotes,allShares:allShares||(allVotes&&denominator>0),denominator,derivedTotal:total===null&&allVotes};
 }
 function summarize(record,groupBy='candidate',metric='share'){
  let valid;try{valid=validate(record)}catch(e){return{status:'invalid',message:e.message}}
  if(!valid.rows.length)return{status:'missing',message:'尚未录入数据'};
  if(groupBy==='candidate'&&valid.rows.some(r=>!r.name))return{status:'missing',message:'候选人模式需要填写候选人姓名'};
  const groups=new Map();
  for(const r of valid.rows){const key=groupBy==='party'?r.partyId:r.name+'\u0000'+r.partyId;if(groups.has(key)&&groupBy==='candidate')return{status:'invalid',message:'同一候选人重复，请合并记录'};const a=groups.get(key)||{name:groupBy==='party'?'':r.name,partyId:r.partyId,votes:valid.allVotes?0:null,share:valid.allShares?0:null};if(valid.allVotes)a.votes+=r.votes;if(valid.allShares)a.share+=r.share;groups.set(key,a)}
  const ranked=[...groups.values()],rankKey=valid.allVotes?'votes':'share';
  ranked.sort((a,b)=>(b[rankKey]||0)-(a[rankKey]||0));const leader=ranked[0];
  if(!(leader[rankKey]>0))return{status:'missing',message:'所有记录均为零，尚无最高票者'};
  if(ranked.length>1&&Math.abs(leader[rankKey]-ranked[1][rankKey])<1e-8)return{status:'tie',message:'并列最高',leaders:ranked.filter(r=>Math.abs(r[rankKey]-leader[rankKey])<1e-8)};
  const value=leader[metric==='votes'?'votes':'share'];
  if(value===null||!Number.isFinite(value))return{status:'missing',message:metric==='votes'?'仅有得票率，缺少得票数':'无法计算得票率'};
  return{status:'winner',leader,value,derivedTotal:valid.derivedTotal,totalVotes:valid.denominator};
 }
 // Every numeric fill, swatch and tooltip resolves the same lower-inclusive bin.
 // Absolute counts use rounded thresholds for the current range. Zero stands alone.
 // Share-only automatic domain. Counts and participation retain their own scales.
 function shareCeiling(values){
  const highest=values.reduce((m,v)=>Number.isFinite(v)&&v>=0?Math.max(m,Math.min(100,v)):m,0);
  if(!highest)return 5;
  const step=highest<=5?1:highest<=50?5:10;
  return Math.min(100,Math.max(step,Math.ceil(highest/step)*step));
 }
 const scales=new Map();
 function bands(hex,min=0,max=100,metric='share'){
  if(![min,max].every(Number.isFinite)||max<=min)throw Error('分级上限必须大于下限');
  const key=[hex,min,max,metric].join('/');
  if(scales.has(key))return scales.get(key);
  const unit=({votes:'票',registered:'人',seats:'席',delta:'个百分点'})[metric]||'%';
  const count=['票','人','席'].includes(unit);
  const steps=metric==='delta'?[1,5,10,20,30]:metric==='validRate'?[95,97,98,99,99.5]:
   metric==='turnout'?[40,50,60,70,80]:[20,30,40,50,60];
  const round=n=>Number(n.toPrecision(3));
  const thresholds=metric==='share'&&min===0&&max<100?Array.from({length:Math.max(0,Math.ceil(max/(max<=5?1:max<=50?5:10))-1)},(_,i)=>(i+1)*(max<=5?1:max<=50?5:10)):count?[.2,.4,.6,.8].map(f=>Math.ceil(round(min+(max-min)*f))).filter(n=>n>1&&n<=max):
   steps.map(v=>metric==='delta'?v:round(min+(max-min)*v/100));
  const cuts=[...new Set(thresholds.filter(n=>n>0))];
  const bounds=[0,...cuts],fmt=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:10});
  const result=[{start:0,label:'0'+unit,short:'0',color:'#f5f2e8'},...bounds.map((lo,i)=>{
   const hi=cuts[i],start=count?lo||1:lo;
   const label=count?(hi===start+1?fmt(start):hi?fmt(start)+'–'+fmt(hi-1):'≥'+fmt(start)):
     !lo?(hi?'0 < 值 < '+fmt(hi):'>0'):hi?fmt(lo)+' ≤ 值 < '+fmt(hi):'≥'+fmt(lo);
   const short=!i?(hi?'＜'+fmt(hi):'＞0'):'≥'+fmt(lo);
   return {start,color:stepColor(hex,i,Math.max(1,cuts.length)),label:label+unit,short};
  })];
  if(scales.size>256)scales.clear();
  scales.set(key,result);return result;
 }
 function stepColor(hex,i,last){
  if(!/^#[0-9a-f]{6}$/i.test(hex))hex='#147d68';
  const channels=[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));
  const light=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
  const target=222-(222-Math.min(88,light*.86))*i/last;
  return '#'+channels.map(c=>Math.round(target<light?c*target/light:255-(255-c)*(255-target)/Math.max(1,255-light)).toString(16).padStart(2,'0')).join('');
 }
 function band(hex,value,min,max,metric){
  if(!Number.isFinite(value))return {label:'无数据',color:'#d9dfdc'};
  const rows=bands(hex,min,max,metric);
  if(value<=0)return rows[0];
  for(let i=rows.length-1;i>1;i--)if(value>=rows[i].start)return rows[i];
  return rows[1];
 }
 function shade(hex,value,min,max,metric){return band(hex,value,min,max,metric).color}
 const unitIsRate=m=>['share','turnout','validRate'].includes(m);
 function drawBands(svg,parent,hex,range,metric,x,y,width,height,font,attrs={}){
  const rows=bands(hex,range.min,range.max,metric),w=width/rows.length;
  const group=svg('g',{...attrs,width,'data-scale':metric,'aria-label':rows.map(b=>b.label).join('，')});
  const tick=metric==='votes'?'data-history-vote-tick':metric==='seats'?'data-history-seat-tick':'data-history-rate-tick';
  rows.forEach((b,i)=>{
   const chip=svg('rect',{x:x+i*w,y,width:w,height,fill:b.color,stroke:'#fff','stroke-width':1,'data-band':b.label});
   const tip=svg('title',{});tip.textContent=b.label+(unitIsRate(metric)&&i===rows.length-1?'（上限 100%）':'');chip.append(tip);
   const t=svg('text',{x:x+(i+.5)*w,y:y+height+font*.94,'font-size':font*.76,'text-anchor':'middle',fill:'#354e43',[tick]:i});
   t.textContent=b.short+(i===0?b.label.slice(1):'');
   if(t.textContent.length*font*.46>w-2){t.setAttribute('textLength',w-2);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
   group.append(chip,t);
  });
  parent.append(group);
 }
 // Leading-margin colors use fixed bands, independent of the map's current vote spread.
 // Bands follow the 1/5/10/15/20/25/30+ percentage-point thresholds used
 // in reference election maps. The final band includes 30 and above.
 const marginBandLabels=Object.freeze(['≤1','≤5','≤10','≤15','≤20','≤25','<30','≥30']);
 const marginIntervals=['≤1','>1 至 5','>5 至 10','>10 至 15','>15 至 20','>20 至 25','>25 且 <30','≥30'];
 const marginBandLimits=Object.freeze([1,5,10,15,20,25,30]);
 function marginBandIndex(value){
  if(!Number.isFinite(value)||value<=1)return 0;
  if(value>=30)return 7;
  for(let i=1;i<marginBandLimits.length;i++)if(value<=marginBandLimits[i])return i;
  return 6;
 }
 function marginShade(hex,value){
  const i=marginBandIndex(value);
  return stepColor(hex,i,7);
 }
 function csv(text){
  const rows=[];let row=[],value='',quoted=false;
  text=String(text).replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++}else if(!quoted&&value!=='')throw Error('CSV 引号位置不正确');else quoted=!quoted;}else if(c===','&&!quoted){row.push(value);value='';}else if((c==='\r'||c==='\n')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);if(row.some(x=>x.trim()))rows.push(row);row=[];value='';}else value+=c;}
  if(quoted)throw Error('CSV 引号未闭合');row.push(value);if(row.some(x=>x.trim()))rows.push(row);return rows;
 }
 // Choose a readable whole-unit physical scale close to the target length.
 // Prefer multiples of 5/10 when they fit; never round the actual rendered length.
 function niceScaleDistance(pixelsPerKm,target=100,max=target*1.45){
  if(!(pixelsPerKm>0&&target>0&&max>0))return 0;
  const unit=target/pixelsPerKm<1?.001:1,desired=target/(pixelsPerKm*unit),maxValue=max/(pixelsPerKm*unit);
  const preferred=[5,10,15,20,25,30,40,50,75,100,150,200,250,300,400,500,750,1000,1500,2000,2500,3000,4000,5000];
  const ranked=preferred.filter(v=>v<=maxValue&&v>=desired*.62&&v<=desired*1.45).sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired)||b-a);
  const whole=ranked[0]??Math.max(1,Math.min(Math.floor(maxValue),Math.round(desired)));
  return whole*unit;
 }
 const api={number,validate,summarize,shareCeiling,shade,bands,band,drawBands,marginShade,marginBandIndex,marginBandLabels,marginIntervals,csv,niceScaleDistance};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ElectionCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
