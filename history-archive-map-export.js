/* Shared archive map furniture and export. Keep archive evidence visibly distinct. */
(function(root){
'use strict';
const NS='http://www.w3.org/2000/svg',safe=v=>Number.isSafeInteger(v)&&v>=0;
const ink='#365d49';
function layout(viewBox){
 const [x,y,w,h]=String(viewBox).trim().split(/[ ,]+/).map(Number);
 if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw Error('地图范围无效');
 const width=800,height=Math.max(420,Math.min(980,Math.ceil(740*h/w)+72)),scale=Math.min((width-60)/w,(height-72)/h);
 const pw=w*scale,ph=h*scale,px=(width-pw)/2,py=(height-46-ph)/2;
 const units=scale*10000/6371.0088;
 const km=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500,1000].reduce((a,b)=>Math.abs(b*units-100)<Math.abs(a*units-100)?b:a);
 return {x,y,w,h,width,height,pw,ph,px,py,scale,km,length:km*units};
}
function exportRows(rows,all=false){
 return rows.filter(r=>all||r.elected===true||r.elected===null&&r.reportedElected===true).slice().sort((a,b)=>String(a.county||'').localeCompare(String(b.county||''),'zh-CN')||String(a.district||'').localeCompare(String(b.district||''),'zh-CN',{numeric:true})||(b.votes??-1)-(a.votes??-1)).map(r=>[
 [r.county,r.district].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · '),r.number??'—',r.name||'姓名待核',r.party?(r.listedParty?'表列：':'')+r.party:'待核',r.gender||'—',r.incumbent===true?'现任':'—',safe(r.votes)?r.votes.toLocaleString('zh-CN'):'—',Number.isFinite(r.share)?r.share.toFixed(2)+'%':'—',r.elected===true?'当选':r.elected===false?'':r.reportedElected===true?'表列，待核':'待核'
 ]);
}
const api={layout,exportRows};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}root.HistoryArchiveMapExport=api;
const svg=(tag,a={},text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function frame(graph){
 const l=layout(graph.getAttribute('viewBox')),out=svg('svg',{viewBox:'0 0 '+l.width+' '+l.height,role:'group','aria-label':graph.getAttribute('aria-label')||'历史档案地图','data-archive-map-frame':'true',preserveAspectRatio:'xMidYMid meet'});
 out.style.cssText='width:100%;height:clamp(320px,60vh,640px);display:block';
 graph.removeAttribute('style');graph.setAttribute('x',l.px);graph.setAttribute('y',l.py);graph.setAttribute('width',l.pw);graph.setAttribute('height',l.ph);
 graph.parentNode.insertBefore(out,graph);out.append(graph);
 const furniture=svg('g',{'pointer-events':'none','font-family':root.HistoryExport.FONT});
 const north=svg('g',{'data-decoration':'north-arrow',transform:'translate('+(l.width-23)+' 18)'});
 north.append(svg('path',{d:'M0,8L-8,32L0,26L8,32Z',fill:ink}),svg('path',{d:'M0,8L0,26L8,32Z',fill:'#fff',stroke:ink,'stroke-width':.8}),svg('text',{x:0,y:0,'font-size':12,'font-weight':600,'text-anchor':'middle',fill:ink},'N'));
 const sy=l.height-17,sx=24,bar=svg('g',{'data-decoration':'scale-bar','data-distance-km':l.km,'data-length':l.length});
 bar.append(svg('rect',{x:sx-15,y:sy-22,width:l.length+42,height:34,rx:4,fill:'#ffffffed'}));
 for(let i=0;i<2;i++)bar.append(svg('rect',{x:sx+i*l.length/2,y:sy,width:l.length/2,height:5,fill:i?'#fff':ink,stroke:ink,'stroke-width':.7}));
 for(let i=0;i<3;i++)bar.append(svg('text',{x:sx+i*l.length/2,y:sy-6,'font-size':10,'text-anchor':'middle',fill:ink},Number(((l.km<1?l.km*1000:l.km)*i/2).toFixed(2))+(i===2?(l.km<1?' m':' km'):'')));
 furniture.append(north,bar);out.append(furniture);return out;
}
function appendTable(out,width,height,rows){
 if(!rows.length)return {width,height};
 const headers=['选区','号次','姓名','档案政党','性别','现任','得票数','得票率','当选'],widths=[184,50,104,154,46,52,94,75,94],tw=widths.reduce((a,b)=>a+b,0),W=Math.max(width,tw+40),X=(W-tw)/2;
 const lines=rows.map(row=>row.map((v,i)=>root.HistoryExport.wrap(String(v),Math.max(4,Math.floor((widths[i]-12)/6)))));
 const hs=lines.map(r=>Math.max(26,Math.max(...r.map(v=>v.length))*16+10)),top=height+40,H=top+28+hs.reduce((a,b)=>a+b,0)+20;
 const old=svg('g',{transform:'translate('+((W-width)/2)+' 0)'});old.append(...Array.from(out.children));
 out.setAttribute('width',W);out.setAttribute('height',H);out.setAttribute('viewBox','0 0 '+W+' '+H);
 out.append(svg('rect',{width:W,height:H,fill:'#fff'}),old,svg('text',{x:X,y:height+25,'font-size':16,'font-weight':700,fill:ink},'候选人档案（表列结果及待核字段分别保留）'));
 let y=top;
 function renderRow(r,h,header,i){
  out.append(svg('rect',{x:X,y,width:tw,height:h,fill:header?'#e7eee8':i%2?'#f5f8f5':'#fff',stroke:'#d0ddd4','stroke-width':.5}));
  let x=X;for(const [j,c] of r.entries()){const text=svg('text',{x:x+6,y:y+17,'font-size':12,fill:'#233d39','font-weight':header?700:400});c.forEach((v,k)=>text.append(svg('tspan',{x:x+6,dy:k?16:0},v)));out.append(text);x+=widths[j]}y+=h;
 }
 renderRow(headers.map(x=>[x]),28,true,0);lines.forEach((r,i)=>renderRow(r,hs[i],false,i));
 return {width:W,height:H};
}
function build(frame,options){
 const copy=frame.cloneNode(true);copy.removeAttribute('style');
 const result=root.HistoryExport.decorate(copy,{title:options.title,notes:[...options.notes,(typeof state!=='undefined'?state.exportSettings?.note:'')||''].filter(Boolean),legend:options.legend||[]});
 const settings=typeof state!=='undefined'?state.exportSettings:null;
 const rows=settings?.winnerTable===false?[]:exportRows(options.rows||[],settings?.candidateScope==='all');
 const size=appendTable(result.out,result.width,result.height,rows);
 return {source:new XMLSerializer().serializeToString(result.out),...size};
}
function attach(graph,options){
 const out=frame(graph),toolbar=el('div',undefined,'history-view-switch');toolbar.setAttribute('data-archive-map-export','true');
 const info=el('span','导出档案地图','data-help');toolbar.append(info);
 const exportMap={title:options.title,frame:out,ready:()=>out.isConnected,source:()=>build(out,options).source};
 const buttons=[];
 for(const ext of ['png','svg','pdf']){
  const b=el('button',ext.toUpperCase(),'button quiet');b.type='button';b.setAttribute('aria-label','导出档案地图 '+ext.toUpperCase());buttons.push(b);
  b.onclick=async()=>{buttons.forEach(x=>x.disabled=true);try{
   const {source,width,height}=build(out,options),blob=ext==='svg'?new Blob([source],{type:'image/svg+xml'}):ext==='png'?await root.HistoryExport.pngBlob(source,width,height,true):await root.HistoryExport.pdfBlob(source,width,height,true);
   const a=el('a'),url=URL.createObjectURL(blob);a.href=url;a.download=root.HistoryExport.filename(options.title)+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }catch(e){if(typeof toast==='function')toast('档案地图导出失败：'+e.message);else info.textContent='导出失败：'+e.message}finally{buttons.forEach(x=>x.disabled=false)}};
  toolbar.append(b);
 }
 out.after(toolbar);return exportMap;
}
api.attach=attach;
})(typeof globalThis!=='undefined'?globalThis:this);
