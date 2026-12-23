import json,gzip,hashlib,copy,sys
from pathlib import Path
R=Path(sys.argv[1]);D=Path(sys.argv[2]);load=lambda p:json.loads(p.read_bytes())
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
pp=R/'reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz';p=json.loads(gzip.decompress(pp.read_bytes()));f=load(D/'formal.json');data=load(D/'preflight.json');mp=R/'assets/village-elections/manifest.json';M=load(mp);md=next(x for x in M['datasets'] if x['id']=='2004-president-regional')
sourcekeys=['registered_voters','ballots_cast','valid_votes','invalid_votes']; totalNew=0; totalMaps=0; sourceProof={'rows':{},'scope':'Direct official parent codes and independent NCCU; original archive vote/name and profile code disagreement preserved; no judicial local results','sourcePins':[x for x in p['sourcePins']['direct'] if x[0].startswith(('10006-','10019-'))]+[x for x in p['sourcePins']['mirror'] if x[0].startswith(('elbase','elctks','elprof','formal'))]+p['sourcePins']['nccu']+[x for x in p['sourcePins']['maps'] if x[0].startswith(('10006-Dec','10019-Dec'))], 'heldWest':'25 raw direct rows, NCCU 24 labels because two distinct 吉龍里 codes 0039 and 0050 are merged, sum matches; 2002 official administrative revision establishes 双龍里 created, but exact 2004 original electoral code-to-name not adequately independently confirmed. Preserve all 25 held for now.'}
for co in ['10006','10019']:
 path=R/'assets/village-elections/2004-president-regional'/f'{co}.json';s=load(path);old=copy.deepcopy(s['units']);q=p['counties'][co];m=p['mapProof']['county'][co];new=[];extraMaps=0;roster=load(D/f'{co}-Dec2004.json');rindex={x['originalReportingKey']:x for x in roster['units']};geom=load(R/m['file']);byid={x['id']:x for x in geom};assert hashlib.sha256((R/m['file']).read_bytes()).hexdigest()==m['renderSHA256']
 for key,v in data.items():
  if not key.startswith(co+':'):continue
  town=key.split(':')[1]; fr=[x for x in f['rows'] if x['county']==s['county'] and x.get('town_official')==town and x['level']=='town'];ft=fr[0]['town'];prof=next(x for x in f['townProfiles'] if x['county']==s['county'] and x['town']==ft);assert v['total']==[x['votes'] for x in sorted(fr,key=lambda x:int(x['number']))]+[prof[x]for x in sourcekeys]
  sourceProof['rows'][key]=v
  for r in v['rows']:
   d=r['risTown'][-3:];l=r['code'];k=d+':'+l;uid=co[:2]+':'+co[2:]+':00:'+k;arch='030'+co[-2:];drow={'key':[d,l],'name':r['name'],'townOfficial':town,'town':ft,'archiveCode':[arch,r['archiveTownCode'],l],'profileArchiveCode':[arch,r['archiveProfileTownCode'],l],'risTownCode':r['risTown'],'stats':r['stats'],'votes':r['votes']};assert k not in q['rows'];q['rows'][k]=drow
   u=copy.deepcopy(old[0]);
   for field in ['historicalHouseholdVillageCode','sameYearLegislativeUnitId','historicalHouseholdVillageCodeEvidence','nccuNameVariant']:u.pop(field,None)
   ro=rindex[r['officialRosterKey']];u.update(id=uid,town=ft,townOfficial=town,townCode=r['risTown'],name=ro['name'] if r['name']==ro['nameOfficial'] else r['name'],nameOfficial=r['name'],originalReportingCode=l,originalReportingKey=uid,archiveReportingKey=arch[:2]+':'+arch[2:]+':00:'+r['archiveTownCode']+':'+l,profileArchiveReportingKey=':'.join(drow['profileArchiveCode']),statistics=dict(zip(sourcekeys,r['stats'])),votes=[[s['candidates'][i]['id'],r['votes'][i]]for i in range(2)])
   if r['name']!=r['nccuName']:
    var={'originalName':r['name'],'nccuName':r['nccuName'],'votes':r['votes'],'statistics':r['stats'],'scope':'same original town and all six values match uniquely; original CEC labels retained; only clear character variants'};p['orthographyAdjudications'][co+':'+k]=var;u['nccuNameVariant']=var
   if r['mapId']:
    ftr=byid[r['mapId']];assert ftr['nameOfficial']==r['name'] and ftr['townId']==r['risTown'] and ftr['townOfficial']==town
    u.update(historicalHouseholdVillageCode=r['mapId'],sameYearLegislativeUnitId=ro['id'],historicalHouseholdVillageCodeEvidence='2004年3月直接原村票与12月区域民代原名、原乡镇、原里连续代码一致；2011历史参考，非当届法定界。')
    s['historicalReferenceScope']['unitCodes'][uid]=r['mapId'];m['refs'][k]={'mapId':r['mapId'],'legislativeUnitId':ro['id'],'townCode':r['risTown'],'name':r['name'],'townOfficial':town,'oldReportingCode':l};extraMaps+=1
   if r['archiveTownCode']!=r['archiveProfileTownCode']:
    u['archiveTownCodeAdjudication']={'originalVoteArchiveTownCode':r['archiveTownCode'],'originalProfileArchiveTownCode':r['archiveProfileTownCode'],'officialTown':town,'sameYearLegislativeUnitId':ro['id'],'decision':'官方直接票表、投票统计、政大及同年原区里名册指向同乡；固定电子票表与名录错误挂接乡，其原码保留；两乡父项精确闭合。'}
   new.append(u)
  del q['held'][town];q['acceptedTownCount']+=1
 n=len(new);q['acceptedUnits']+=n;q['heldOriginalUnits']-=n;m['count']+=extraMaps;s['units']+=new;assert s['units'][:len(old)]==old
 s['coverage'].update(status='complete' if not q['held'] and not q['nccuHeldTowns'] else 'partial',includedOriginalUnits=q['acceptedUnits'],excludedOriginalUnits=q['heldOriginalUnits']+q['nccuRejectedUnits'],remainingTowns=sorted(set(q['held'])|set(q['nccuHeldTowns'])))
 s['verification']['taichungSupplement']={'directCEC':'record','archive':'all candidate/stat figures agree; one historical archive wrong parent conserved','nccu':'all six source fields exact with one orthographic variant','taiwanvotes':'prior archive-based discrepant parent; not represented as same-grain agreement for new scope','proof':'reports/research-handoffs/20261223-2004-taichung-parent-roster/preflight.json'}
 dump(path,s); mc=next(x for x in md['counties'] if x['code']==co);mc['units']+=n;mc['villages']+=n;mc['towns']=q['acceptedTownCount'];md['unitCount']+=n;md['candidateVoteCells']+=2*n;totalNew+=n;totalMaps+=extraMaps
 print(co,n,extraMaps,q['acceptedUnits'],m['count'])
p['accepted']['units']+=totalNew;p['accepted']['towns']+=3;p['accepted']['voteCells']+=2*totalNew;p['accepted']['statisticsCells']+=4*totalNew;p['accepted']['historicalReferenceCandidates']+=totalMaps;p['heldOriginalUnits']-=totalNew;p['expandedScope']+='; 43 Taichung three original town scopes after direct CEC/NCCU/December roster revalidation and preserved archive parent discrepancy.'
assert totalNew==43 and totalMaps==42;sourceProof['newUnits']=totalNew;sourceProof['newReferences']=totalMaps
sp=R/'reports/research-handoffs/20261223-2004-taichung-parent-roster/preflight.json';dump(sp,sourceProof);p['taichungParentAdjudication']={'proofFile':str(sp.relative_to(R)),'sha256':hashlib.sha256(sp.read_bytes()).hexdigest(),'units':43,'references':42}
pp.write_bytes(gzip.compress(json.dumps(p,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(mp,M)
core=R/'history-village-core.js';s=core.read_text();forold=[('"10006":{"county":"台中县","rows":368,"n":301,','"10006":{"county":"台中县","rows":389,"n":321,'),('"10019":{"county":"台中市","rows":166,"n":128,','"10019":{"county":"台中市","rows":188,"n":150,')];
for a,b in forold:assert s.count(a)==1;s=s.replace(a,b)
core.write_text(s)
