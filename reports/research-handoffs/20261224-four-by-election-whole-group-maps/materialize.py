import json,pathlib,hashlib
P=pathlib.Path;load=lambda p:json.loads(P(p).read_text());dump=lambda p,v:P(p).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n');sha=lambda p:hashlib.sha256(P(p).read_bytes()).hexdigest()
f='assets/by-election-combined-village-returns.json';pack=load(f);proof=load('reports/research-handoffs/20261224-four-by-election-whole-group-maps/whole-group-reference-proof.json')
spec=[('10008','南投县','2011-10012','2009-nantou-d1'),('10005','苗栗县','2015-10309','2015-miaoli-d2'),('10013','屏东县','2015-10309','2015-pingtung-d3'),('10015','花莲县','2011-10012','2010-hualien')]
pins={}
for (cid,p),(code,county,ver,slug) in zip(proof.items(),spec):
 c=pack['cases'][cid];refs=[];n=0;pinrows=[]
 assert not p['held']
 for i,r in enumerate(p['accepted']):
  names=r['members'];codes=r['mapCodes'];n+=len(names);s=r['render'];t=r['wholeGroupTotals'];members=list(map(list,zip(codes,names)));derived=r['derivedWholeGroup'];shape={**s,'id':slug+'-group-'+str(i+1),'county':county,'town':r['town'],'townId':codes[0][:8],'name':r['printedGroup'],'groupOnly':True}
  assert len(set(c[:8] for c in codes))==1
  vals={'ballotVotes':t[:-4],'turnout':dict(zip(('valid','invalid','ballots','electorate'),t[-4:]))}
  refs.append({'town':r['town'],'printedGroup':r['printedGroup'],'members':members,'stations':r['stations'],'originalGroupStations':r['originalGroupStations'],'derivedWholeGroup':derived,**vals,'shape':shape})
  pinrows.append([r['town'],r['printedGroup'],members,r['stations'],r['originalGroupStations'],derived,t,shape['id']])
 version='2011年12月参考版' if ver=='2011-10012' else '2014年9月参考版';path=f'assets/by-election-village-reference/{ver}/{code}-{slug}-groups.json'
 obj={'schemaVersion':1,'contestId':cid,'date':c['date'],'referenceVersion':version,'exactElectionDayBoundary':False,'sourceGeometrySHA256':p['sourceGeometrySHA256'],'form8SHA256':p['officialForm8SHA256'],'groupCount':len(refs),'memberCount':n,'groups':refs}
 dump(path,obj)
 ref={'file':path,'sha256':sha(path),'version':version,'exactElectionDayBoundary':False,'groupCount':len(refs),'memberCount':n,'sourceSHA256':p['sourceGeometrySHA256'],'sourceUrl':p['sourceGeometryUrl'],'sourceLabel':'内政部历史村里界参考图','derivedGroupCount':sum(x['derivedWholeGroup'] for x in refs),'scopeBasis':'official-form8'}
 c['groupReference']=ref
 pins[cid]={'ref':ref,'rows':pinrows,'county':county}
dump(f,pack)
# fixed historical-group expected identities, original & expanded totals; existing Taichung code remains intact.
s=P('history-by-election-core.js').read_text()
anchor=' function combinedVillageReferenceRows(grouped,data){'
fn=''' const earlierCombinedReferencePins=Object.freeze(PINS);
 function earlierCombinedReferenceRows(grouped,data){
  const pin=earlierCombinedReferencePins[data?.contestId],p=grouped?.groupReference;
  if(!pin||!p||JSON.stringify(p)!==JSON.stringify(pin.ref)||data.schemaVersion!==1||data.date!==grouped.date||data.referenceVersion!==p.version||data.exactElectionDayBoundary!==false||data.sourceGeometrySHA256!==p.sourceSHA256||data.form8SHA256!==grouped.form8SHA256||data.groupCount!==p.groupCount||data.memberCount!==p.memberCount||!Array.isArray(data.groups)||data.groups.length!==pin.rows.length||grouped.groups?.length!==pin.rows.length)return null;
  const seen=new Set(),stations=new Set(),out=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(let i=0;i<pin.rows.length;i++){
   const [town,name,members,ids,original,derived,values,shapeId]=pin.rows[i],g=data.groups[i],r=grouped.groups[i],z=g?.shape,t=g?.turnout;
   if(!g||!r||!z||!t||g.town!==town||r.town!==town||g.printedGroup!==name||r.printedGroup!==name||!same(g.members,members)||!same(g.stations,ids)||!same(g.originalGroupStations,original)||!same(r.stations,original)||g.derivedWholeGroup!==derived||!same([...g.ballotVotes,t.valid,t.invalid,t.ballots,t.electorate],values)||z.groupOnly!==true||z.id!==shapeId||z.town!==town||z.county!==pin.county||z.townId!==members[0][0].slice(0,8)||z.name!==name||typeof z.d!=='string'||!z.d.startsWith('M')||!z.d.endsWith('Z')||!Array.isArray(z.box)||z.box.length!==4||!z.box.every(Number.isFinite)||z.box[2]<=z.box[0]||z.box[3]<=z.box[1]||!Array.isArray(z.labelAnchor)||z.labelAnchor.length!==2||!z.labelAnchor.every(Number.isFinite))return null;
   if(!derived&&!same([r.ballotVotes,r.turnout.valid,r.turnout.invalid,r.turnout.ballots,r.turnout.electorate].flat(),values))return null;
   for(const [id] of members){if(seen.has(id))return null;seen.add(id)}
   for(const id of ids){if(stations.has(id))return null;stations.add(id)}
   const max=Math.max(...g.ballotVotes),leaders=max>0?g.ballotVotes.map((v,j)=>v===max?j:-1).filter(j=>j>=0):[];
   out.push({unit:{townNameAsPrinted:town,villageNameAsPrinted:name,ballotVotes:g.ballotVotes,turnout:t,derivedWholeGroup:derived},shape:z,leaders,memberIds:members.map(v=>v[0]),groupOnly:true,stations:ids});
  }
  return seen.size===p.memberCount?out:null;
 }
 function combinedVillageReferenceRows(grouped,data){
 if(Object.hasOwn(earlierCombinedReferencePins,data?.contestId))return earlierCombinedReferenceRows(grouped,data);
'''.replace('PINS',json.dumps(pins,ensure_ascii=False,separators=(',',':')))
assert s.count(anchor)==1;P('history-by-election-core.js').write_text(s.replace(anchor,fn))
