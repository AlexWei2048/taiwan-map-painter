/* Constituency-town intersections use the actual projected source polygons.
 * Never infer village membership from votes or paint an unresolved whole town. */
(function(root){
 'use strict';
 const pc=typeof module!=='undefined'&&module.exports?require('./assets/polygon-clipping-0.15.7.min.js'):root.polygonClipping;
 const shapeCache=new WeakMap(),clipCache=new WeakMap();
 function rings(d){
  if(typeof d!=='string'||!d||/[a-ce-km-uw-y]/i.test(d.replace(/[MLZ]/g,'').replace(/[eE][+-]?\d+/g,'')))return [];
  const result=[];
  for(const part of d.split('M').filter(Boolean)){
   const ns=(part.match(/[-+]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)||[]).map(Number);
   if(ns.length<6||ns.length%2||ns.some(n=>!Number.isFinite(n)))continue;
   const ring=[];
   for(let i=0;i<ns.length;i+=2){const p=[ns[i],ns[i+1]];if(!ring.length||ring.at(-1)[0]!==p[0]||ring.at(-1)[1]!==p[1])ring.push(p)}
   if(ring.length<3)continue;
   if(ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])ring.push(ring[0]);
   if(ring.length>=4&&Math.abs(signedArea(ring))>1e-9)result.push(ring);
  }
  return result;
 }
 function signedArea(r){let a=0;for(let i=1;i<r.length;i++)a+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1];return a/2}
 function area(poly){return poly.reduce((sum,p)=>sum+Math.abs(signedArea(p[0]))-p.slice(1).reduce((a,r)=>a+Math.abs(signedArea(r)),0),0)}
 function polygon(shape){
  if(shapeCache.has(shape))return shapeCache.get(shape);
  const rs=rings(shape.d);if(!rs.length)return [];
  // Projected source rings are disjoint shells or holes. Even-odd also
  // preserves the explicit town-minus-villages historical fragments.
  const value=rs.length===1?[[rs[0]]]:pc.xor(...rs.map(r=>[r]));
  shapeCache.set(shape,value);return value;
 }
 function intersection(town,district){
  if(!town?.d||!district?.d)return null;
  let cache=clipCache.get(town);if(!cache){cache=new WeakMap();clipCache.set(town,cache)}
  if(cache.has(district))return cache.get(district);
  let result=null;
  try{
   const base=polygon(town),mask=polygon(district);
   if(base.length&&mask.length){
    const clipped=pc.intersection(base,mask),total=area(base),size=area(clipped);
    if(size>1e-8&&total>0){
     const box=[Infinity,Infinity,-Infinity,-Infinity];
     const d=clipped.flatMap(p=>p.map(r=>{for(const [x,y] of r){box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y)}return 'M'+r.slice(0,-1).map(([x,y])=>x+','+y).join('L')+'Z'})).join('');
     result={d,box,center:[(box[0]+box[2])/2,(box[1]+box[3])/2],fillRule:'evenodd',coverage:Math.min(1,size/total)};
    }
   }
  }catch(error){console.warn('选区乡镇边界求交失败',town.county,town.name,district.name,error.message)}
  cache.set(district,result);return result;
 }
 function fragment(town,district,{partial=false,verified=false,approximate=false}={}){
  if(!partial)return town;
  if(!verified)return {...town,unresolvedHistorical:true,historicalBoundaryNote:'当届部分里归属或边界尚未核实；保留乡镇位置示意，不对整个乡镇填色。'};
  // Complementary constituency = township minus the verified clipped other half.
  // Avoid a second XOR/intersection of nearly coincident projected edges.
  let clipped;
  if(district?.complementOf){const other=intersection(town,district.complementOf);if(other&&other.coverage>0&&other.coverage<0.999999)clipped={d:town.d+' '+other.d,box:town.box,center:town.center,fillRule:'evenodd',coverage:1-other.coverage};}
  else clipped=intersection(town,district);
  if(!clipped||clipped.coverage>=0.999999)return {...town,unresolvedHistorical:true,historicalBoundaryNote:'当届部分里图形未能可靠裁切；不以整乡镇替代选区边界。'};
  return {...town,...clipped,partialTown:true,unresolvedHistorical:false,historicalBoundaryNote:approximate?'按已核实的当届里别归属裁切；里界轮廓为沿革对应的近似图形。':'按选区边界裁切，仅显示该乡镇市区属于本选区的部分里。'};
 }
 const api={rings,area,intersection,fragment};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryTownGeometry=api;
})(typeof window==='undefined'?{}:window);
