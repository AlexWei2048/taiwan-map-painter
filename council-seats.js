'use strict';
// One fixed-size symbol per statutory seat. Geography stays neutral.
function councilSeatMode(){if(typeof History2022View!=='undefined'&&History2022View.seatMode())return true;return state.workspaceMode==='prediction'&&state.fillMode==='prediction'&&state.predictionOffice==='council'&&state.level==='council'&&!!state.county}
function councilSeatDistrictFor(f){return typeof History2022View!=='undefined'&&History2022View.seatMode()?History2022View.districtFor(f):predictionDistrictFor(f)}
function councilSeatDisplayCount(d){if(!d)return 1;return typeof History2022View!=='undefined'&&History2022View.seatMode()?Math.max(1,History2022View.seatRows(d).filter(Boolean).length):Math.max(1,Number(d.seats)||1)}
function councilSeatRows(d){
 if(typeof History2022View!=='undefined'&&History2022View.seatMode())return History2022View.seatRows(d);
 const cs=directoryCandidates(d),record=state.predictions[d.id],picked=new Set(record?.winners||[]);
 const winners=cs.filter(c=>picked.has(c.id)).sort((a,b)=>{
  const pa=predictionParty(a.party),pb=predictionParty(b.party);
  return state.palette.findIndex(p=>p.id===pa.id)-state.palette.findIndex(p=>p.id===pb.id)||pa.id.localeCompare(pb.id)||cs.indexOf(a)-cs.indexOf(b);
 });
 return Array.from({length:Number(d.seats)||0},(_,i)=>winners[i]||null);
}
function councilCountyPresentation(){return councilSeatMode()||state.workspaceMode==='free'&&state.level==='council'&&!!state.county}
function historicalLegislativeSeatMode(){
 return typeof History2022View!=='undefined'&&History2022View.active()&&
  History2022View.legislativeBadgesMode?.()===true&&
  History2022View.legislativeScale?.()!=='national'&&!!state.county;
}
const baseCouncilScene=sceneSpec;
// Matching council and historical multi-member constituencies share one
// fixed-size canvas so their logos, callouts, and font sizes have the same scale.
sceneSpec=function(){if(historicalCombinedMap())return baseCouncilScene();return councilCountyPresentation()||historicalLegislativeSeatMode()?
 {width:1600,height:1450+furnitureFooterHeight(),pad:80,font:26}:baseCouncilScene()};
const baseCouncilPanels=identityPanelLayouts;
identityPanelLayouts=function(){
 if(historicalCombinedMap()){const panels=baseCouncilPanels();return councilSeatMode()?panels.map(prepareCouncilSeatPanel):panels}
 if(!councilCountyPresentation())return baseCouncilPanels();
 const ids=panelIdentities(),spec=sceneSpec(),a=contentArea(spec),gap=28;
 const split=ids.length===3&&ids[0]==='regional';
 const b=identityPanelBounds();
 return ids.map((identity,i)=>{
  let area;
  if(split){const cut=a.left+(a.right-a.left)*.65;area=i===0?{left:a.left,right:cut-gap,top:a.top+52,bottom:a.bottom}:{left:cut,right:a.right,top:a.top+52+(i-1)*(a.bottom-a.top+gap)/2,bottom:a.top+(i)*(a.bottom-a.top+gap)/2-gap/2}}
  else{const w=(a.right-a.left-gap*(ids.length-1))/ids.length;area={left:a.left+i*(w+gap),right:a.left+i*(w+gap)+w,top:a.top+52,bottom:a.bottom}}
  const items=currentItems().filter(f=>featureElectorate(f)===identity),pad=35;
  const scale=Math.min((area.right-area.left-pad*2)/(b[2]-b[0]),(area.bottom-area.top-pad*2)/(b[3]-b[1]));
  const panel={identity,label:electorateName(identity),items,area,t:{scale,tx:(area.left+area.right)/2-(b[0]+b[2])/2*scale,ty:(area.top+area.bottom)/2-(b[1]+b[3])/2*scale,labelLeft:area.left,labelRight:area.right,area}};
  return councilSeatMode()?prepareCouncilSeatPanel(panel):panel;
 });
};
function councilSeatPlacement(f,n,t,used,items){
 const a=t.area,anchor=mapLabelAnchor(f,t)||{x:f.center[0]*t.scale+t.tx,y:f.center[1]*t.scale+t.ty},size=32,pitch=39,pad=8;
 const shapes=Array.from({length:Math.min(n,8)},(_,i)=>{const cols=i+1,rows=Math.ceil(n/cols);return{cols,rows,w:cols*pitch-pitch+size+pad*2,h:rows*pitch-pitch+size+40}}).sort((a,b)=>Math.abs(a.w/a.h-1.3)-Math.abs(b.w/b.h-1.3));
 const candidates=[];
 for(let y=Math.max(a.top+35,f.box[1]*t.scale+t.ty);y<Math.min(a.bottom-20,f.box[3]*t.scale+t.ty);y+=18)
  for(let x=Math.max(a.left+15,f.box[0]*t.scale+t.tx);x<Math.min(a.right-15,f.box[2]*t.scale+t.tx);x+=18)candidates.push({x,y});
 candidates.unshift(anchor);candidates.sort((p,q)=>Math.hypot(p.x-anchor.x,p.y-anchor.y)-Math.hypot(q.x-anchor.x,q.y-anchor.y));
 const rect=(p,s)=>[p.x-s.w/2,p.y-s.h/2,p.x+s.w/2,p.y+s.h/2];
 const clear=r=>r[0]>=a.left+6&&r[2]<=a.right-6&&r[1]>=a.top+20&&r[3]<=a.bottom-6&&!used.some(u=>leaderOverlap(r,u));
 const inside=r=>[[r[0],r[1]],[r[2],r[1]],[r[0],r[3]],[r[2],r[3]]].every(([x,y])=>regionContains(f,x,y,t))&&!councilSeatBoundaryTouchesRect(f,[(r[0]-t.tx)/t.scale,(r[1]-t.ty)/t.scale,(r[2]-t.tx)/t.scale,(r[3]-t.ty)/t.scale]);
 for(const p of candidates)for(const s of shapes){const r=rect(p,s);if(clear(r)&&inside(r)){used.push(r);return{...p,...s,rect:r,anchor,size,pitch,outside:false}}}
 // External cards must clear the complete map, not only other districts' centres.
 const external=[];
 for(let y=a.top+70;y<a.bottom-45;y+=20)for(let x=a.left+35;x<a.right-35;x+=20)external.push({x,y});
 external.sort((p,q)=>Math.hypot(p.x-anchor.x,p.y-anchor.y)-Math.hypot(q.x-anchor.x,q.y-anchor.y));
 let best=null,bestScore=Infinity;
 for(const p of external)for(const s of shapes){
  const r=rect(p,s),distance=Math.hypot(Math.max(r[0]-anchor.x,0,anchor.x-r[2]),Math.max(r[1]-anchor.y,0,anchor.y-r[3]));
  // Prefer nearby frames, while avoiding long single-column seat strips.
  const score=distance+Math.hypot(p.x-anchor.x,p.y-anchor.y)*.25+Math.max(s.w/s.h,s.h/s.w)*32;
  if(score>=bestScore||!clear(r)||councilSeatRectTouchesLand(r,items,t))continue;
  bestScore=score;best={...p,...s,rect:r,anchor,size,pitch,outside:true};
 }
 if(best){used.push(best.rect);return best}
 return null;
}
const councilSeatRings=new WeakMap();
function councilSeatRectTouchesLand(rect,items,t){
 const r=[(rect[0]-t.tx)/t.scale,(rect[1]-t.ty)/t.scale,(rect[2]-t.tx)/t.scale,(rect[3]-t.ty)/t.scale];
 for(const f of items){
  if(!leaderOverlap(r,f.box))continue;
  if([[rect[0],rect[1]],[rect[2],rect[1]],[rect[0],rect[3]],[rect[2],rect[3]]].some(([x,y])=>regionContains(f,x,y,t)))return true;
  if(councilSeatBoundaryTouchesRect(f,r))return true;
 }
 return false;
}
function councilSeatBoundaryTouchesRect(f,r){
  let rings=councilSeatRings.get(f);
  if(!rings){rings=f.d.split(/M/i).filter(Boolean).map(part=>{const v=part.match(/-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)||[];return Array.from({length:Math.floor(v.length/2)},(_,i)=>[Number(v[i*2]),Number(v[i*2+1])])});councilSeatRings.set(f,rings)}
  for(const ring of rings)for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length];if(leaderIn(p[0],p[1],r)||leaderCross(p[0],p[1],q[0],q[1],r))return true}
 return false;
}
const councilSeatPanelCache=new Map();
function prepareCouncilSeatPanel(panel){
 const key=[state.county,panel.identity,panel.t.scale,panel.t.tx,panel.t.ty,panel.area.bottom,panel.items.map(f=>f.id+':'+councilSeatDisplayCount(councilSeatDistrictFor(f))).join(',')].join('/');
 // The date-specific polygons can arrive after a base-map render.
 // Identical IDs, seat counts and camera bounds do not imply identical paths.
 const prior=councilSeatPanelCache.get(key);
 if(prior&&prior.items.length===panel.items.length&&prior.items.every((f,i)=>{
  const next=panel.items[i];
  return f===next||(f.d===next.d&&f.referenceDate===next.referenceDate&&
   ['box','center','labelAnchor'].every(k=>String(f[k])===String(next[k])));
 }))return {...prior,items:panel.items};
 const initial={...panel.t},cx=(panel.area.left+panel.area.right)/2,cy=(panel.area.top+panel.area.bottom)/2;
 for(let attempt=0;attempt<10;attempt++){
  const factor=Math.pow(.88,attempt);panel.t={...initial,scale:initial.scale*factor,tx:cx+(initial.tx-cx)*factor,ty:cy+(initial.ty-cy)*factor};
  const placements=new Map(),used=[];
  for(const f of [...panel.items].sort((a,b)=>(a.box[2]-a.box[0])*(a.box[3]-a.box[1])-(b.box[2]-b.box[0])*(b.box[3]-b.box[1]))){
   const q=councilSeatPlacement(f,councilSeatDisplayCount(councilSeatDistrictFor(f)),panel.t,used,panel.items);if(!q)break;placements.set(f.id,q);
  }
  if(placements.size===panel.items.length){panel.seatPlacements=placements;if(councilSeatPanelCache.size>60)councilSeatPanelCache.clear();councilSeatPanelCache.set(key,panel);return panel}
 }
 throw Error('席次框布局空间不足，请缩小地图范围');
}

function councilSeatLeaderPoints(q,frames,existing=[]){
 const a=[q.anchor.x,q.anchor.y],r=q.rect,clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const ports=[[r[0],clamp(a[1],r[1]+12,r[3]-12)],[r[2],clamp(a[1],r[1]+12,r[3]-12)],[clamp(a[0],r[0]+12,r[2]-12),r[1]],[clamp(a[0],r[0]+12,r[2]-12),r[3]]];
 const candidates=[];
 for(const b of ports){
  candidates.push([a,[b[0],a[1]],b],[a,[a[0],b[1]],b]);
  for(const fraction of [.2,.5,.8]){const x=a[0]+(b[0]-a[0])*fraction,y=a[1]+(b[1]-a[1])*fraction;candidates.push([a,[x,a[1]],[x,b[1]],b],[a,[a[0],y],[b[0],y],b])}
 }
 let best=null,bestCost=Infinity;
 for(const points of candidates){
  const compact=points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]),segments=mapLeaderSegments(compact);
  let cost=segments.reduce((sum,[[x,y],[xx,yy]])=>sum+Math.hypot(xx-x,yy-y),0)+compact.length*5;
  for(const segment of segments){const [[x,y],[xx,yy]]=segment;if(leaderCross(x,y,xx,yy,r))cost+=1e7;for(const frame of frames)if(leaderIn(x,y,frame)||leaderIn(xx,yy,frame)||leaderCross(x,y,xx,yy,frame))cost+=1e6;for(const prior of existing)if(mapLeaderSegmentConflict(segment,prior))cost+=10000}
  if(cost<bestCost){bestCost=cost;best=compact}
 }
 return best;
}
function drawCouncilSeats(group,interactive){
 group.replaceChildren();
 const historical=typeof History2022View!=='undefined'&&History2022View.seatMode(),badgeRoot=historical?svgEl('g',{id:'historySeatBadges'}):group,leaderRoot=historical?svgEl('g',{id:'historySeatBadgeLeaders','pointer-events':'none'}):group;
 if(historical)group.append(leaderRoot,badgeRoot);
 for(const panel of identityPanelLayouts()){
  const cached=panel.seatPlacements,routed=[];
  const layer=svgEl('g',{'data-council-seat-panel':panel.identity}),leaders=svgEl('g',{'data-seat-leaders':panel.identity,'pointer-events':'none'});if(historical){leaderRoot.append(leaders);badgeRoot.append(layer)}else{layer.append(leaders);group.append(layer)}
  // Place the most constrained districts first.
  for(const f of [...panel.items].sort((a,b)=>(a.box[2]-a.box[0])*(a.box[3]-a.box[1])-(b.box[2]-b.box[0])*(b.box[3]-b.box[1]))){
   const d=councilSeatDistrictFor(f);if(!d)continue;
   const seats=historical?councilSeatRows(d).filter(Boolean):councilSeatRows(d),q=cached.get(f.id);
   const badgeRows=historical?[...seats.filter(Boolean).reduce((map,c)=>map.set(c.party,(map.get(c.party)||0)+1),new Map())].map(([party,count])=>({party,count})).sort((a,b)=>b.count-a.count||a.party.localeCompare(b.party,'zh')):[];
   const g=svgEl('g',{'data-seat-district':d.id,'data-seat-region':f.id,'data-seat-count':seats.length,'data-seat-placement':q.outside?'outside':'inside','data-history-badge-mode':historical?'seats':'predicted'});layer.append(g);
   if(q.outside){
    const points=councilSeatLeaderPoints(q,[...cached.values()].filter(other=>other!==q).map(other=>other.rect),routed),path=points.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join('');routed.push(...mapLeaderSegments(points));
    leaders.append(svgEl('path',{d:path,fill:'none',style:'fill:none;stroke:#fff;stroke-width:2.1px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.94','vector-effect':'non-scaling-stroke','data-seat-leader-halo':d.id}));
    leaders.append(svgEl('path',{d:path,fill:'none',style:'fill:none;stroke:#537d6b;stroke-width:0.9px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.78','vector-effect':'non-scaling-stroke','data-seat-leader':d.id}));
    leaders.append(svgEl('circle',{cx:q.anchor.x,cy:q.anchor.y,r:4,fill:'#537d6b',style:'stroke:#fff;stroke-width:1.4px','data-seat-anchor':d.id}));
   }
   g.append(svgEl('rect',{x:q.rect[0],y:q.rect[1],width:q.w,height:q.h,rx:9,fill:q.outside?'#ffffffed':'#ffffff55',stroke:q.outside?'#dce5df':'none','data-seat-frame':d.id}));
   const name=svgEl('text',{x:q.x,y:q.rect[1]+22,'text-anchor':'middle','font-size':24,fill:'#294a3a','paint-order':'stroke',stroke:'#fff','stroke-width':4,'data-label':f.id,'data-placement':'district-number'});const number=districtMapNumber(f);name.textContent=number||f.name;if(number?districtNumbersVisible():state.labels)g.append(name);
   seats.forEach((c,i)=>{

    const row=Math.floor(i/q.cols),col=i%q.cols,rowCount=Math.min(q.cols,seats.length-row*q.cols),x=q.x+(col-(rowCount-1)/2)*q.pitch-q.size/2,y=q.rect[1]+33+row*q.pitch;
    const p=c?predictionParty(c.party):null,emblem=p&&!['其他','其他政党'].includes(c.party)?logoFor(p):'',slot=svgEl('g',{'data-seat-slot':i,'data-seat-status':c?(c.history?'elected':'predicted'):'empty','data-seat-party':p?.id||'','data-seat-candidate':c?.id||'',...(historical&&c?{'data-history-seat-badge':c.party,'data-history-seat-count':1,role:'img','aria-label':c.party+'当选1席'}:{})});
    const title=svgEl('title');title.textContent=c?candidateDisplayName(c)+' · '+c.party:'尚未预测';slot.append(title);
    slot.append(svgEl('circle',{cx:x+q.size/2,cy:y+q.size/2,r:q.size/2,fill:c&&!emblem?'#91999f':'#fff',stroke:c&&!emblem?'#91999f':'#8b9c92','stroke-width':1.8}));
    if(emblem)appendCircularPartyLogo(slot,emblem,x,y,q.size,{'data-seat-logo':p.id});g.append(slot);
   });
   if(interactive){g.setAttribute('role','button');g.setAttribute('tabindex','0');const composition=badgeRows.map(item=>item.party+' '+item.count+'席').join('、');g.setAttribute('aria-label',historical?shortDirectoryName(d)+'，'+(composition||'暂无当选席次资料'):shortDirectoryName(d)+'，应选'+seats.length+'席，已预测'+seats.filter(Boolean).length+'席');g.style.cursor='pointer';g.setAttribute('pointer-events','all');g.onpointerenter=()=>toggleLabelRegionHighlight(f,true);g.onpointerleave=()=>toggleLabelRegionHighlight(f,false);g.onfocus=()=>toggleLabelRegionHighlight(f,true);g.onblur=()=>toggleLabelRegionHighlight(f,false);g.onclick=()=>{if(typeof History2022View!=='undefined'&&History2022View.seatMode())History2022View.openRegion(f);else openPredictionDistrict(d)};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}}}
  }
 }
}

/* Historical 1992–2004 regional legislative constituencies render with the
 * SAME seat placement algorithm and exact visual primitives as council maps.
 * Never replace elected-person seats with one aggregate party dot.
 * Nationwide historical maps remain county-name only.
 */
function legislativeSeatPlacementFallback(f,n,t,used,items){
 const a=t.area,anchor=mapLabelAnchor(f,t)||{x:f.center[0]*t.scale+t.tx,y:f.center[1]*t.scale+t.ty};
 const size=32,pitch=39,pad=8,cols=Math.min(8,Math.max(1,Math.ceil(Math.sqrt(n*1.3)))),
  rows=Math.ceil(n/cols),w=(cols-1)*pitch+size+pad*2,h=(rows-1)*pitch+size+40;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 let best=null,bestCost=Infinity;
 // Council's strict geometric placement should ordinarily succeed. This
 // fallback only keeps every historic seat visible in rare crowded views.
 for(let y=a.top+20+h/2;y<=a.bottom-8-h/2;y+=29)
  for(let x=a.left+8+w/2;x<=a.right-8-w/2;x+=29){
   const rect=[x-w/2,y-h/2,x+w/2,y+h/2],
    overlapping=used.reduce((sum,r)=>sum+
     Math.max(0,Math.min(rect[2],r[2])-Math.max(rect[0],r[0]))*
     Math.max(0,Math.min(rect[3],r[3])-Math.max(rect[1],r[1])),0);
   if(overlapping)continue;
   const land=councilSeatRectTouchesLand(rect,items,t)?9000:0,
    cost=land+Math.hypot(x-anchor.x,y-anchor.y)+Math.max(w/h,h/w)*25;
   if(cost<bestCost){best={x,y,w,h,cols,rows,rect,anchor,size,pitch,outside:true};bestCost=cost}
  }
 if(best){used.push(best.rect);return best}
 const x=clamp(anchor.x,a.left+w/2+8,a.right-w/2-8),y=clamp(anchor.y,a.top+h/2+20,a.bottom-h/2-8);
 const rect=[x-w/2,y-h/2,x+w/2,y+h/2];used.push(rect);
 return{x,y,w,h,cols,rows,rect,anchor,size,pitch,outside:true};
}
function drawHistoricalLegislativeSeats(group,t,interactive=false,items=currentItems()){
 const all=items.filter(f=>f.center&&f.d);
 const sorted=all.map(f=>({f,
   seats:[...History2022View.legislativeSeatRows(f)].sort((a,b)=>
    state.palette.findIndex(p=>p.id===predictionParty(a.party).id)-
    state.palette.findIndex(p=>p.id===predictionParty(b.party).id)||
    a.party.localeCompare(b.party,'zh')||b.votes-a.votes)
  })).filter(item=>item.seats.length)
  .sort((a,b)=>(a.f.box[2]-a.f.box[0])*(a.f.box[3]-a.f.box[1])-
    (b.f.box[2]-b.f.box[0])*(b.f.box[3]-b.f.box[1]));
 const placements=new Map(),used=[];
 for(const {f,seats} of sorted){
  const q=councilSeatPlacement(f,seats.length,t,used,all)||
   legislativeSeatPlacementFallback(f,seats.length,t,used,all);
  placements.set(f.id,q);
 }
 const root=svgEl('g',{'data-history-legislative-seat-layer':'true',
  'data-seat-style':'council','data-seat-layout':'inside-first'}),
  leaders=svgEl('g',{'data-history-legislative-seat-leaders':'true','pointer-events':'none'}),
  badges=svgEl('g',{'data-history-legislative-seat-badges':'true'});
 root.append(leaders,badges);
 const routed=[],allRects=[...placements.values()].map(q=>q.rect);
 for(const {f,seats} of sorted){
  const q=placements.get(f.id),composition=HistoryLegislative.seatBadgeComposition(seats);
  const g=svgEl('g',{'data-seat-district':f.id,'data-history-seat-district':f.id,
   'data-seat-region':f.id,'data-history-seat-card':'true','data-seat-count':seats.length,
   'data-seat-grid-columns':q.cols,'data-seat-grid-rows':q.rows,
   'data-seat-placement':q.outside?'outside':'inside','data-history-badge-mode':'seats',
   'data-seat-style':'council','aria-label':f.name+'：'+composition.map(p=>p.party+p.seats+'席').join('，')});
  if(q.outside){
   const route=councilSeatLeaderPoints(q,allRects.filter(r=>r!==q.rect),routed);
   if(route){
    const d=route.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join('');
    routed.push(...mapLeaderSegments(route));
    leaders.append(svgEl('path',{d,fill:'none',
     style:'fill:none;stroke:#fff;stroke-width:2.1px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.94',
     'vector-effect':'non-scaling-stroke','data-seat-leader-halo':f.id}));
    leaders.append(svgEl('path',{d,fill:'none',
     style:'fill:none;stroke:#537d6b;stroke-width:0.9px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.78',
     'vector-effect':'non-scaling-stroke','data-seat-leader':f.id}));
    leaders.append(svgEl('circle',{cx:q.anchor.x,cy:q.anchor.y,r:4,fill:'#537d6b',
     style:'stroke:#fff;stroke-width:1.4px','data-seat-anchor':f.id}));
   }
  }
  // Shared council styling: no shadow, frosted frame inside districts, solid
  // white in callout space, 24px district number, 32px circular seat logos.
  g.append(svgEl('rect',{x:q.rect[0],y:q.rect[1],width:q.w,height:q.h,rx:9,
   fill:q.outside?'#ffffffed':'#ffffff55',stroke:q.outside?'#dce5df':'none',
   'data-seat-frame':f.id,'data-historical-seat-frame':f.id}));
  const number=districtMapNumber(f)||HistoryLegislative.districtNumber(f.number||f.name);
  const title=svgEl('text',{x:q.x,y:q.rect[1]+22,'text-anchor':'middle',
   'font-size':24,fill:'#294a3a','paint-order':'stroke',stroke:'#fff',
   'stroke-width':4,'data-history-seat-number':number||f.name,
   'data-label':f.id,'data-placement':'district-number'});
  title.textContent=number||f.name;
  if(number?districtNumbersVisible():state.labels)g.append(title);
  seats.forEach((seat,i)=>{
   const row=Math.floor(i/q.cols),col=i%q.cols,
    rowCount=Math.min(q.cols,seats.length-row*q.cols),
    x=q.x+(col-(rowCount-1)/2)*q.pitch-q.size/2,
    y=q.rect[1]+33+row*q.pitch;
   const p=predictionParty(seat.party),
    emblem=!['其他','其他政党'].includes(seat.party)?logoFor(p):'',
    slot=svgEl('g',{'data-seat-slot':i,'data-seat-status':'elected',
     'data-seat-party':p?.id||'','data-history-seat-badge':seat.party,
     'data-history-seat-count':1,role:'img','aria-label':seat.party+'当选1席'});
   const tip=svgEl('title');tip.textContent=seat.name+' · '+seat.party;slot.append(tip);
   slot.append(svgEl('circle',{cx:x+q.size/2,cy:y+q.size/2,r:q.size/2,
    fill:emblem?'#fff':'#91999f',stroke:emblem?'#8b9c92':'#91999f',
    'stroke-width':1.8}));
   if(emblem)appendCircularPartyLogo(slot,emblem,x,y,q.size,
    {'data-seat-logo':p.id,'data-historical-party-logo':seat.party});
   g.append(slot);
  });
  if(interactive){
   g.setAttribute('role','button');g.setAttribute('tabindex','0');
   g.style.cursor='pointer';g.setAttribute('pointer-events','all');
   g.onpointerenter=()=>toggleLabelRegionHighlight(f,true);
   g.onpointerleave=()=>toggleLabelRegionHighlight(f,false);
   g.onfocus=()=>toggleLabelRegionHighlight(f,true);
   g.onblur=()=>toggleLabelRegionHighlight(f,false);
   g.onclick=()=>paint(f);
   g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}};
  }else g.setAttribute('pointer-events','none');
  badges.append(g);
 }
 group.append(root);
}
const baseCouncilSeatHighlight=toggleLabelRegionHighlight;
toggleLabelRegionHighlight=function(f,active){baseCouncilSeatHighlight(f,active);for(const group of $('labels').querySelectorAll('[data-seat-region]'))if(group.dataset.seatRegion===String(f.id))group.classList.toggle('seat-region-highlighted',active)};
const baseCouncilRenderLabels=renderLabels;
renderLabels=function(){if(!councilSeatMode())return baseCouncilRenderLabels();clearTimeout(navigationLabelTimer);navigationLabelTimer=0;mapNumberRows=[];drawCouncilSeats($('labels'),true);renderMapNumberTable()};
const baseCouncilLabels=drawIdentityPanelLabels;
drawIdentityPanelLabels=function(group,interactive=false,exportAll=false){if(councilSeatMode())drawCouncilSeats(group,interactive);else baseCouncilLabels(group,interactive,exportAll)};
const baseCouncilFill=predictionFill;
predictionFill=function(f){return councilSeatMode()?'#f0f3ed':baseCouncilFill(f)};
const baseCouncilSeatCounts=predictionPartyCounts;
predictionPartyCounts=function(){return councilSeatMode()?councilCountySeatCounts(state.county):baseCouncilSeatCounts()};
const baseCouncilCaption=predictionLegendCaption;
predictionLegendCaption=function(){return councilSeatMode()?'每圆一席；空心圆尚未预测，党徽表示预测当选，灰圆表示无可用党徽':baseCouncilCaption()};
const baseCouncilRender=render;
render=function(){document.getElementById('canvas').classList.toggle('council-seats-mode',councilCountyPresentation()||historicalLegislativeSeatMode());baseCouncilRender()};
if(data)render();
