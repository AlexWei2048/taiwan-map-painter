/* Shared historical analysis export utilities. No prediction state. */
(function(root){
'use strict';
const FONT='Microsoft YaHei, PingFang SC, Arial, sans-serif';
const SOURCE='数据来源：台湾地区选举事务主管机构和地方政府公开资料；   制图：岛屿调色盘；   测试和推广：星夜长街';
const NS='http://www.w3.org/2000/svg';
function pngScale(w,h){return Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0?Math.max(0,Math.min(3,Math.floor(16000/Math.max(w,h)),Math.floor(Math.sqrt(55000000/(w*h))))):0}
function filename(v){return String(v||'历史选举资料').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,180)||'历史选举资料'}
function wrap(value,limit){const a=[];let line='',width=0;for(const ch of String(value)){const n=/[^\x00-\x7f]/.test(ch)?2:1;if(width+n>limit&&line){a.push(line);line='';width=0}line+=ch;width+=n}if(line)a.push(line);return a}
// Normalize export-only map annotations in final output pixels. SVG geometry
// remains unchanged; distance is recalculated from each panel's own calibration.
function normalizeMapAnnotations(graph,{scale}){
 const doc=graph.ownerDocument,make=(tag,attrs,text)=>{const n=doc.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n};
 const effective=node=>{let z=scale;for(let p=node;p&&p!==graph;p=p.parentElement){const list=p.transform?.baseVal;for(let i=0;i<(list?.numberOfItems||0);i++){const m=list.getItem(i).matrix;z*=Math.hypot(m.a,m.b)}if(p.localName==='svg'){const b=p.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number);if(b?.length===4&&b[2]>0&&b[3]>0)z*=Math.min(Number(p.getAttribute('width'))/b[2],Number(p.getAttribute('height'))/b[3])}}return z};
 for(const label of graph.querySelectorAll('text[data-label],text[data-by-village-label]')){
  const z=effective(label);if(!(z>0))continue;const f=13/z,old=Number(label.getAttribute('font-size')),y=Number(label.getAttribute('y'));label.setAttribute('font-size',f);if(label.hasAttribute('stroke-width'))label.setAttribute('stroke-width',f*.23);
  if(old>0)for(const line of label.querySelectorAll('tspan[y]'))line.setAttribute('y',y+(Number(line.getAttribute('y'))-y)*f/old);
 }
 for(const north of graph.querySelectorAll('[data-decoration="north-arrow"]')){
  const parent=north.parentElement,z=effective(parent);if(!(z>0))continue;let x,y,oldText;
  if(north.localName==='g'){const m=north.transform?.baseVal?.getItem(0)?.matrix;x=m?.e;y=m?.f}else{oldText=north.nextElementSibling;if(oldText?.localName==='text'&&oldText.textContent==='N'){x=Number(oldText.getAttribute('x'));y=Number(oldText.getAttribute('y'))}}
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const replacement=make('g',{'data-decoration':'north-arrow',transform:'translate('+x+' '+y+') scale('+(1/z)+')'});
  replacement.append(make('text',{'font-size':13,'text-anchor':'middle',fill:'#365d49'},'N'),make('path',{d:'M0,3L-6,24L0,19L6,24Z',fill:'#365d49',stroke:'#fff'}),make('path',{d:'M0,5L0,18L5,22Z',fill:'#fff'}));north.replaceWith(replacement);oldText?.remove();
 }
 for(const bar of graph.querySelectorAll('[data-decoration="scale-bar"]')){
  const z=effective(bar),rect=bar.querySelectorAll(':scope > rect')[1],oldLength=Number(bar.dataset.length),oldKm=Number(bar.dataset.distanceKm);
  if(!rect||!(z>0&&oldLength>0&&oldKm>0))continue;
  const px=Number(bar.dataset.pixelsPerKm)||oldLength/oldKm,km=root.ElectionCore.niceScaleDistance(px,120/z,174/z),length=km*px,x=Number(rect.getAttribute('x')||0),y=Number(rect.getAttribute('y')||0),u=1/z,ink='#365d49';
  bar.dataset.distanceKm=km;bar.dataset.length=length;bar.dataset.pixelsPerKm=px;
  bar.replaceChildren(make('rect',{x:x-5*u,y:y-20*u,width:length+10*u,height:29*u,fill:'#ffffffed',rx:3*u}),make('rect',{x,y,width:length,height:5*u,fill:'#fff',stroke:ink,'stroke-width':.7*u}),make('rect',{x,y,width:length/2,height:5*u,fill:ink}),make('text',{x,y:y-5*u,'font-size':13*u,fill:ink},km<1?Number((km*1000).toPrecision(4))+' 米':km+' 公里'));
 }
}
function decorate(graph,opts={}){
 const copy=graph.cloneNode(true),doc=graph.ownerDocument;
 const raw=copy.getAttribute('data-trend-export-viewbox')||copy.getAttribute('viewBox')||'';
 const [x,y,w,h]=raw.trim().split(/[ ,]+/).map(Number);
 if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw Error('图表尺寸无效');
 const svg=(tag,attrs,text)=>{const n=doc.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=root.XinhuaWording?.normalize(text)||text;return n};
 const width=opts.width||Math.max(700,Math.ceil(w)),padding=20,plotWidth=width-padding*2,plotHeight=Math.ceil(h*plotWidth/w);
 if(opts.prepareGraph)opts.prepareGraph(copy,{viewBox:[x,y,w,h],plotWidth,plotHeight,scale:plotWidth/w});
 const titles=opts.title?wrap(opts.title,Math.floor(plotWidth/10)):[];
 const head=titles.length?titles.length*23+16:12;
 const legends=opts.legend||[],bandGroups=opts.bandGroups||[],items=[];let lx=padding,ly=head+plotHeight+24+bandGroups.length*56;
 for(const entry of legends){const name=String(entry.label||''),swatchSpace=26,lines=wrap(name,Math.floor((plotWidth-swatchSpace)/7));for(const [idx,line] of lines.entries()){const size=Math.min(plotWidth,Math.max(90,Array.from(line).reduce((sum,ch)=>sum+(/[^\x00-\x7f]/.test(ch)?13:7),swatchSpace)));if(lx+size>width-padding){lx=padding;ly+=23}items.push({x:lx,y:ly,color:idx===0?entry.color:null,tieColors:idx===0?entry.tieColors:null,text:line,size});lx+=size;if(idx<lines.length-1){lx=padding;ly+=23}}}
 if(opts.prepareGraph){const rows=new Map();for(const item of items){if(!rows.has(item.y))rows.set(item.y,[]);rows.get(item.y).push(item)}for(const row of rows.values()){const last=row[row.length-1],offset=Math.max(0,width-padding-last.x-last.size);for(const item of row)item.x+=offset}}
 const footerY=legends.length?ly+26:head+plotHeight+20+bandGroups.length*56;
 const notes=[SOURCE,...(typeof opts.notes==='function'?opts.notes(copy):(opts.notes||[]))].flatMap(v=>wrap(v,Math.floor(plotWidth/6)));
 const height=footerY+notes.length*16+18;
 const out=svg('svg',{xmlns:NS,viewBox:'0 0 '+width+' '+height,width,height,'font-family':FONT});
 out.append(svg('rect',{width,height,fill:'#fff'}));titles.forEach((line,i)=>out.append(svg('text',{x:padding,y:24+i*23,'font-size':18,'font-weight':700,fill:'#233d39'},line)));
 copy.removeAttribute('id');copy.removeAttribute('data-trend-export-viewbox');copy.setAttribute('viewBox',[x,y,w,h].join(' '));copy.setAttribute('x',padding);copy.setAttribute('y',head);copy.setAttribute('width',plotWidth);copy.setAttribute('height',plotHeight);
 copy.setAttribute('font-family',FONT);for(const n of copy.querySelectorAll('[tabindex]'))n.removeAttribute('tabindex');
 out.append(copy);
 for(const [i,band] of bandGroups.entries()){
  const y=head+plotHeight+24+i*56,group=svg('g',{'data-export-band-party':band.label});
  group.append(svg('text',{x:padding,y,'font-size':13,'font-weight':600,fill:'#233d39'},band.label));
  root.ElectionCore.drawBands(svg,group,band.hex,band.range,band.metric,padding,y+7,Math.min(520,plotWidth),18,14);
  out.append(group);
 }
 for(const item of items){let fill=item.color,swatchWidth=11;if(item.tieColors?.length){const colors=item.tieColors.map(p=>p.color);if(colors.length===1)fill=colors[0];else{const id='history-export-legend-tie-'+items.indexOf(item),period=3*colors.length,defs=svg('defs',{}),pattern=svg('pattern',{id,patternUnits:'userSpaceOnUse',width:period,height:period,patternTransform:'rotate(45)'});colors.forEach((c,i)=>pattern.append(svg('rect',{x:i*3,y:0,width:3.05,height:period,fill:c})));defs.append(pattern);out.append(defs);fill='url(#'+id+')'}}if(fill)out.append(svg('rect',{x:item.x,y:item.y-11,width:swatchWidth,height:11,rx:2,fill,stroke:'#9eaaa2','stroke-width':.6}));out.append(svg('text',{x:item.x+(fill?swatchWidth+5:0),y:item.y,'font-size':12,fill:'#233d39'},item.text))}
 notes.forEach((line,i)=>out.append(svg('text',{x:padding,y:footerY+i*16,'font-size':12,fill:'#567365'},line)));
 root.XinhuaWording?.fixNode?.(out);return {out,width,height};
}
// Render the same decorated SVG for PNG and PDF; all Chinese text and logos
// are rendered by the browser, without a third-party library or a print dialog.
async function rasterBlob(source,w,h,mime,allowDownscale=false){
 const scale=pngScale(w,h)||(allowDownscale&&w>0&&h>0?Math.min(1,15990/Math.max(w,h),Math.sqrt(54000000/(w*h))):0);if(!scale)throw Error('图片尺寸过大，请使用 SVG 导出');
 let url,img,canvas;
 try{
  url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('图片读取失败，请使用 SVG 导出'));img.src=url});
  canvas=document.createElement('canvas');canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('当前设备无法创建画布，请使用 SVG');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,mime==='image/jpeg'?.98:undefined));
  if(!blob||blob.type!==mime)throw Error('图片生成失败，请使用 SVG');
  return {blob,width:canvas.width,height:canvas.height};
 }finally{if(canvas){canvas.width=0;canvas.height=0}if(img){img.onload=null;img.onerror=null;img.removeAttribute('src')}if(url)URL.revokeObjectURL(url)}
}
async function pngBlob(source,w,h,allowDownscale=false){return (await rasterBlob(source,w,h,'image/png',allowDownscale)).blob}
// Minimal single-page PDF with an embedded high-resolution RGB JPEG.
// Preserve the complete chart's aspect ratio instead of forcing it onto A4.
function pdfFromJpeg(jpeg,pixelWidth,pixelHeight,chartWidth,chartHeight){
 if(![pixelWidth,pixelHeight,chartWidth,chartHeight].every(v=>Number.isFinite(v)&&v>0)||!Number.isInteger(pixelWidth)||!Number.isInteger(pixelHeight))throw Error('PDF 尺寸无效');
 const scale=Math.min(.75,14400/Math.max(chartWidth,chartHeight)),w=(chartWidth*scale).toFixed(4),h=(chartHeight*scale).toFixed(4);
 const chunks=[],offsets=[0],encoder=new TextEncoder();let length=0;
 function add(value){const bytes=typeof value==='string'?encoder.encode(value):value;chunks.push(bytes);length+=bytes.byteLength;}
 function object(id,parts){offsets[id]=length;add(id+' 0 obj\n');for(const part of parts)add(part);add('\nendobj\n');}
 add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));
 object(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 object(2,['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
 object(3,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>']);
 object(4,['<< /Type /XObject /Subtype /Image /Width '+pixelWidth+' /Height '+pixelHeight+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>\nstream\n',jpeg,'\nendstream']);
 const contents='q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ\n';
 object(5,['<< /Length '+encoder.encode(contents).byteLength+' >>\nstream\n',contents,'endstream']);
 const xref=length;add('xref\n0 6\n0000000000 65535 f \n');
 for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
async function pdfBlob(source,w,h,allowDownscale=false){const result=await rasterBlob(source,w,h,'image/jpeg',allowDownscale);return pdfFromJpeg(new Uint8Array(await result.blob.arrayBuffer()),result.width,result.height,w,h);}
function pdfFromJpegs(pages){
 if(!pages.length)throw Error('没有可导出的 PDF 页面');const encoder=new TextEncoder(),chunks=[],offsets=[0];let length=0;
 const add=value=>{const b=typeof value==='string'?encoder.encode(value):value;chunks.push(b);length+=b.byteLength};
 const obj=(id,parts)=>{offsets[id]=length;add(id+' 0 obj\n');for(const part of parts)add(part);add('\nendobj\n')};
 add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,['<< /Type /Pages /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+pages.length+' >>']);
 pages.forEach((p,i)=>{const id=3+i*3,scale=Math.min(.75,14400/Math.max(p.width,p.height)),w=(p.width*scale).toFixed(4),h=(p.height*scale).toFixed(4),body='q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ\n';obj(id,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>']);obj(id+1,['<< /Type /XObject /Subtype /Image /Width '+p.pixelWidth+' /Height '+p.pixelHeight+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpeg.byteLength+' >>\nstream\n',p.jpeg,'\nendstream']);obj(id+2,['<< /Length '+encoder.encode(body).byteLength+' >>\nstream\n',body,'endstream'])});
 const xref=length;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}
async function pdfPages(pages){const result=[];for(const p of pages){const r=await rasterBlob(p.source,p.width,p.height,'image/jpeg',true);result.push({width:p.width,height:p.height,pixelWidth:r.width,pixelHeight:r.height,jpeg:new Uint8Array(await r.blob.arrayBuffer())})}return pdfFromJpegs(result)}
// Archive exports preserve reported versus confirmed values. Unknown numeric fields stay blank.
function archiveCsv(records,normalize=v=>String(v??'')){
 const ballot={regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',occupation:'职业团体',party:'名单',overseas:'侨选',unknown:'待核'};
 const header=['年份','选举类别','地区','票种','选区','号次','姓名','政党','政党核验','原表政党','登记原印党籍／推荐','市志原印推荐栏','公报姓名','公报登记性别','公报明确推荐','公报来源','性别','现任','得票数','得票率（%）','已核当选','档案表列当选','资料状态'];
 const number=v=>Number.isSafeInteger(v)&&v>=0?v:'';
 const yn=v=>v===true?'是':v===false?'否':'';
 const text=v=>normalize(v??'');
 const rows=[...records].sort((a,b)=>String(a.county||'').localeCompare(String(b.county||''),'zh-CN')||String(a.district||'').localeCompare(String(b.district||''),'zh-CN',{numeric:true})||String(a.ballot||'').localeCompare(String(b.ballot||''))||(b.votes??-1)-(a.votes??-1)||(a.number??Infinity)-(b.number??Infinity));
 const office={mayor:'县市长',council:'县市议员',township:'乡镇市区长',legislative:'立法机构民代','provincial-council':'台湾省议员','national-assembly':'“国大代表”'};
 const out=rows.map(r=>[r.year??'',office[r.office]||r.office,text(r.county),ballot[r.ballot]||text(r.ballot),text(r.district),number(r.number),text(r.name),text(r.party),r.party?(r.listedParty?'表列，待核':'按现有证据收录'):'待核',text(r.reportedParty),text(r.recommendationAsPrinted),text(r.chronicleRecommendationAsPrinted),text(r.bulletinName),text(r.bulletinGender),text(r.bulletinRecommendation),text(r.bulletinSource),text(r.gender),yn(r.incumbent),number(r.votes),Number.isFinite(r.share)?r.share.toFixed(6):'',yn(r.elected),yn(r.reportedElected),text(r.sourceStatus||'档案资料，待核')]);
 const cell=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 return '\ufeff'+[header,...out].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
function archiveControls({title,records,graph=null,notes=[],legend=[],normalize}){
 const doc=graph?.ownerDocument||root.document,bar=doc.createElement('div');bar.className='row';bar.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem;margin:.5rem 0';
 const message=doc.createElement('span');message.className='data-help';message.setAttribute('role','status');
 const download=(blob,name)=>{const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=filename(name);doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 function button(label,fn){const b=doc.createElement('button');b.type='button';b.className='button quiet';b.textContent=label;b.onclick=async()=>{b.disabled=true;message.textContent='';try{await fn();message.textContent='已生成下载文件。'}catch(e){message.textContent=e.message||'导出失败'}finally{b.disabled=false}};bar.append(b)}
 button('导出候选人 CSV',()=>download(new Blob([archiveCsv(records,normalize)],{type:'text/csv;charset=utf-8'}),title+'-候选人档案.csv'));
 if(graph)for(const format of ['SVG','PNG','PDF'])button('导出 '+format,async()=>{
  if(!graph.isConnected||graph.getAttribute('data-archive-geography-ready')!=='true'||!graph.getAttribute('viewBox'))throw Error('地图尚未通过几何核对，请先查阅表格或稍后重试。');
  const {out,width,height}=decorate(graph,{title,legend,width:1080,prepareGraph:normalizeMapAnnotations,notes:['仅为已收录历史档案，不代表当届完整或全部原件已核。',...notes]});
  const source=new XMLSerializer().serializeToString(out);
  const blob=format==='SVG'?new Blob([source],{type:'image/svg+xml'}):format==='PNG'?await pngBlob(source,width,height,true):await pdfBlob(source,width,height,true);
  download(blob,title+'.'+format.toLowerCase());
 });
 bar.append(message);return bar;
}
// Archive maps retain their raw projected geographic viewBox. Attach furniture
// only after their historical geometry has passed its scope checks.
function archiveMapFurniture(graph,county=''){
 const bounds=(graph.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number);
 const [x,y,w,h]=bounds;
 if(bounds.length!==4||![x,y,w,h].every(Number.isFinite)||!(w>0&&h>0)||!graph.querySelector('path[d]'))throw Error('地图尚未通过几何核对');
 if(!root.ElectionCore?.niceScaleDistance)throw Error('地图比例尺暂不可用');
 const u=Math.min(w,h)/360,ink='#365d49',originY=({'澎湖县':500,'金门县':190,'连江县':80}[county]||300),centerY=y+h/2;
 const px=10000/6371.0088*Math.cosh((originY-centerY)/10000);
 const km=root.ElectionCore.niceScaleDistance(px,42*u,59*u),length=km*px;
 if(!(Number.isFinite(length)&&length>0&&length<w*.5))throw Error('地图比例尺尺寸无效');
 const doc=graph.ownerDocument,make=(tag,attrs,text)=>{const a=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(text!==undefined)a.textContent=text;return a};
 const group=make('g',{'data-archive-map-furniture':'true','pointer-events':'none'});
 const nx=x+w-12*u,ny=y+12*u,sx=x+12*u,sy=y+h-12*u;
 const north=make('g',{'data-decoration':'north-arrow',transform:'translate('+nx+' '+ny+') scale('+u+')'});
 north.append(make('text',{'font-size':11,'text-anchor':'middle',fill:ink},'N'),make('polygon',{points:'0,3 -5,20 0,16 5,20',fill:ink}),make('polygon',{points:'0,5 0,15 4,18',fill:'#fff'}));
 const bar=make('g',{'data-decoration':'scale-bar','data-distance-km':km,'data-length':length,'data-pixels-per-km':px});
 bar.append(make('rect',{x:sx-3*u,y:sy-15*u,width:length+6*u,height:23*u,rx:2*u,fill:'#ffffffed'}),make('rect',{x:sx,y:sy,width:length,height:4*u,fill:'#fff',stroke:ink,'stroke-width':.6*u}),make('rect',{x:sx,y:sy,width:length/2,height:4*u,fill:ink}),make('text',{x:sx,y:sy-4*u,'font-size':11*u,fill:ink},km<1?Number((km*1000).toPrecision(4))+' 米':km+' 公里'));
 group.append(north,bar);graph.querySelector('[data-archive-map-furniture]')?.remove();graph.append(group);graph.setAttribute('data-archive-geography-ready','true');
 return {km,length,pixelsPerKm:px};
}
const api={FONT,SOURCE,pngScale,filename,wrap,normalizeMapAnnotations,archiveMapFurniture,decorate,pngBlob,pdfBlob,pdfFromJpeg,pdfPages,pdfFromJpegs,archiveCsv,archiveControls};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryExport=api;
})(typeof window==='undefined'?globalThis:window);
