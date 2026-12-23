function reconcilePresident2004Initial(s){
 const proof=read('reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
 const q=proof.counties[s.countyCode],mp=proof.mapProof.county[s.countyCode],H=read('assets/history-president-2004.json',p=>JSON.parse(fs.readFileSync(p)));
 const issues=[];let checks=0;
 const ok=(condition,scope,field)=>{if(condition)checks++;else issues.push({scope,field,state:'conflict'});};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), norm=x=>String(x).replaceAll('臺','台');
 if(!q||!mp||s.year!==2004||s.office!=='president'||s.ballot!=='regional'||s.electionDate!=='2004-03-20'||s.tallyBasis!=='initial_opening_2004_03_20'||s.judicialRecountLowerLevelAvailable!==false||s.county!==q.county)return {checks,issues:[{scope:s.county,field:'initial_count_scope',state:'conflict'}]};
 const con=H.contests.find(c=>c.county_name===s.county),ca=H.candidacies.filter(c=>c.contest_id===con?.contest_id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 const refs=mp.refs, map=s.historicalReferenceScope?.unitCodes||{}, expectedStats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const towns=new Map(), seen=new Set(), matches=new Map();
 ok(ca.length===2&&s.candidates.length===2&&s.candidates.every((c,i)=>c.id===ca[i].candidacy_id&&c.number===ca[i].ballot_number&&c.nameOfficial===ca[i].candidate_name_official&&c.officialElected===ca[i].elected_official),s.county,'candidate_roster');
 ok(s.units.length===q.acceptedUnits&&s.coverage.includedOriginalUnits===q.acceptedUnits&&s.coverage.excludedOriginalUnits===q.heldOriginalUnits+q.nccuRejectedUnits&&same(s.coverage.remainingTowns,[...new Set([...Object.keys(q.held),...q.nccuHeldTowns])].sort()),s.county,'accepted_and_held_scope');
 ok(s.historicalReferenceScope?.version==='atlas-segis-201101-2004-presidential-initial-corroborated'&&s.historicalReferenceScope?.date==='2011-01-01'&&Object.keys(map).length===Object.keys(refs).length,s.county,'reference_scope');
 const dec=Object.keys(refs).length?read('assets/village-elections/2004-legislative-regional/'+s.countyCode+'.json',p=>JSON.parse(fs.readFileSync(p))):null;
 const decUnits=new Map((dec?.units||[]).map(u=>[u.id,u]));
 for(const u of s.units){
  const key=u.id.split(':').slice(-2).join(':'),r=q.rows[key],ref=refs[key],scope=u.id;
  if(!r||seen.has(key)){ok(false,scope,'original_village_scope');continue;}seen.add(key);
  const [o,d,l]=r.archiveCode;
  const expectedId=s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+key;
  ok(u.id===expectedId&&u.originalReportingKey===expectedId&&u.originalReportingCode===r.key[1]&&u.archiveReportingKey===o.slice(0,2)+':'+o.slice(2)+':00:'+d+':'+l&&u.profileArchiveReportingKey===r.profileArchiveCode.join(':')&&u.countyCode===s.countyCode&&u.county===q.county&&u.unitType==='village'&&u.sourceCode===null&&u.tallyBasis===s.tallyBasis&&u.nameOfficial===r.name&&u.town===r.town&&norm(u.townOfficial)===norm(r.townOfficial)&&u.contestId===con.contest_id,scope,'original_village_scope');
  ok(expectedStats.every((k,i)=>u.statistics[k]===r.stats[i]),scope,'original_statistics');
  ok(same(u.votes,ca.map((c,i)=>[c.candidacy_id,r.votes[i]])),scope,'original_votes');
  if(ref){
   const v=decUnits.get(ref.legislativeUnitId);
   ok(map[u.id]===ref.mapId&&u.historicalHouseholdVillageCode===ref.mapId&&u.sameYearLegislativeUnitId===ref.legislativeUnitId&&u.townCode===ref.townCode&&u.nameOfficial===ref.name&&v?.nameOfficial===ref.name&&v?.townCode===ref.townCode&&norm(v?.townOfficial)===norm(ref.townOfficial)&&ref.oldReportingCode===r.archiveCode[2],scope,'same_year_historical_reference');matches.set(u.id,ref.mapId);
  }else ok(!Object.hasOwn(map,u.id)&&!u.historicalHouseholdVillageCode&&!u.sameYearLegislativeUnitId,scope,'unmapped_scope');
  if(!towns.has(u.town))towns.set(u.town,[]);towns.get(u.town).push(u);
 }
 ok(seen.size===Object.keys(q.rows).length&&towns.size===q.acceptedTownCount&&same(Object.entries(map).sort(),[...matches].sort()),s.county,'complete_admitted_scope');
 for(const [town,units] of towns){
  const p=H.townProfiles.find(r=>r.county===s.county&&r.town===town), rows=H.rows.filter(r=>r.type==='president'&&r.county===s.county&&r.level==='town'&&r.town===town);
  const votes=Object.fromEntries(rows.map(r=>[r.number,r.votes]));
  const result=compare(units,new Map(ca.map(c=>[c.candidacy_id,c.ballot_number])),p,votes);
  checks+=result.checks;issues.push(...result.issues.map(i=>({scope:town,...i})));
 }
 return {checks,issues};
}
