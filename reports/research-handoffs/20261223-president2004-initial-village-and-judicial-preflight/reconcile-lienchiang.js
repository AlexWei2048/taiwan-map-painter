function reconcilePresident2004Lienchiang(s){
 const proof=read('reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/lienchiang-preflight.json',p=>JSON.parse(fs.readFileSync(p))),H=read('assets/history-president-2004.json',p=>JSON.parse(fs.readFileSync(p))),dec=read('assets/village-elections/2004-legislative-regional/09007.json',p=>JSON.parse(fs.readFileSync(p)));
 const issues=[];let checks=0;const ok=(a,scope,field)=>{if(a)checks++;else issues.push({scope,field,state:'conflict'});};const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const co='连江县',p=s.historicalReferenceScope||{},scope=s.county,towns=new Map();
 const con=H.contests.find(u=>u.county_name===co),ca=H.candidacies.filter(u=>u.contest_id===con.contest_id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 ok(s.year===2004&&s.office==='president'&&s.ballot==='regional'&&s.electionDate==='2004-03-20'&&s.countyCode==='09007'&&s.county===co&&s.nature==='regular'&&s.tallyBasis==='initial_opening_2004_03_20'&&s.judicialRecountLowerLevelAvailable===false&&s.coverageScope==='matsu2004_2012_verified_whole_group_reference'&&s.mapRenderable===false&&s.units.length===8&&new Set(s.units.map(u=>u.id)).size===8,scope,'original_opening_scope');
 ok(s.candidates.length===2&&s.candidates.every((c,i)=>c.id===ca[i].candidacy_id&&c.number===ca[i].ballot_number&&c.nameOfficial===ca[i].candidate_name_official),scope,'candidate_roster');
 ok(s.coverage.includedOriginalUnits===8&&s.coverage.excludedOriginalUnits===0&&p.version==='atlas-segis-201101-2004-lienchiang-president-whole-group'&&p.date==='2011-01-01'&&Object.keys(p.unitCodes||{}).length===1&&Object.keys(p.combinedCodes||{}).length===6,scope,'whole_scope');
 const seen=new Set(),used=new Set(),expectedStats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const u of s.units){
  const x=Object.values(proof.rows).find(x=>x.official.archiveCode[2]===u.originalReportingCode);if(!x||seen.has(u.originalReportingCode)){ok(false,u.id,'source_scope');continue;}seen.add(u.originalReportingCode);
  const r=x.official,[o,d,l]=r.archiveCode,id=o.slice(0,2)+':'+o.slice(2)+':00:'+d+':'+l,du=dec.units.find(v=>v.id===x.decLegislativeId),member=du?.historicalHouseholdMemberCodes||[du?.historicalHouseholdVillageCode];
  ok(u.id===id&&u.originalReportingKey===id&&u.archiveReportingKey===id&&u.profileArchiveReportingKey===r.profileArchiveCode.join(':')&&u.nameOfficial===r.name&&u.town===r.town&&u.townOfficial===r.townOfficial&&u.townCode===du?.townCode&&u.countyCode===s.countyCode&&u.county===co&&u.contestId===con.contest_id&&u.sourceCode===null&&u.tallyBasis===s.tallyBasis&&u.unitType===du?.unitType&&u.sameYearLegislativeUnitId===du?.id&&u.nccuOriginalLabel===x.nccuOriginalLabel&&same(u.referenceMemberNames,du?.referenceMemberNames)&&same(u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode],member),u.id,'whole_group_original_scope');
  ok(expectedStats.every((k,i)=>u.statistics[k]===r.stats[i]),u.id,'original_statistics');
  ok(same(u.votes,ca.map((c,i)=>[c.candidacy_id,r.votes[i]])),u.id,'original_votes');
  const ids=u.unitType==='village'?[p.unitCodes[u.id]]:p.combinedCodes[u.id]||[];
  ok(same(ids,x.mapIds)&&ids.every(i=>!used.has(i)),u.id,'whole_reference');ids.forEach(i=>used.add(i));
  if(!towns.has(u.town))towns.set(u.town,[]);towns.get(u.town).push(u);
 }
 ok(seen.size===8&&towns.size===4&&used.size===16,co,'whole_coverage');
 for(const [town,units] of [...towns.entries(),['',s.units]]){
  const parent=town?H.townProfiles.find(r=>r.county===co&&r.town===town):con,rows=H.rows.filter(r=>r.type==='president'&&r.county===co&&r.level===(town?'town':'county')&&r.town===town);
  const result=compare(units,new Map(ca.map(c=>[c.candidacy_id,c.ballot_number])),parent,Object.fromEntries(rows.map(r=>[r.number,r.votes])));checks+=result.checks;issues.push(...result.issues.map(i=>({scope:town||co,...i})));
 }
 return {checks,issues};
}
