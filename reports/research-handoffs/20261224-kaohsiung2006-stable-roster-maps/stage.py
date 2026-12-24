import pathlib,json,hashlib,copy
R=pathlib.Path('.');O=R/'candidate';O.mkdir(exist_ok=True)
p=json.load(open('screen200608.json'));mfile='assets/village-elections/2006-mayor-regional/64000.json';cfile='assets/village-elections/2006-council-regional/64000.json';s=p['files'][mfile]
may,cou=[json.load(open(x)) for x in [mfile,cfile]]
geometry=json.load(open(s['geometryPath']));g={x['id']:x for x in geometry};mi={u['id']:u for u in may['units']};crows={};mrows={};pairs=[]
sha=lambda b:hashlib.sha256(b).hexdigest()
for mid,a in s['additions'].items():
 u=mi[mid];f=g[a['mapId']]
 q=[r for r in cou['units'] if r['townCode']==u['townCode'] and r['nameOfficial'].rstrip(' ')==u['nameOfficial'] and r.get('originalReportingCode')==u['archiveReportingKey'][2]]
 assert len(q)==1;q=q[0];cid=q['id']
 assert q['townOfficial']==u['townOfficial']==f['townOfficial'] and q['countyOfficial']==u['countyOfficial']==f['countyOfficial']
 assert q['name'].strip()==f['name'] and q['nameOfficial'].rstrip(' ')==f['nameOfficial']==u['nameOfficial']
 assert u['unitType']==q['unitType']=='village' and u['sourceCode']==q['sourceCode']==None and q['sourceAdjudication']=='triple_exact'
 assert mid not in may['historicalReferenceScope']['unitCodes'] and cid not in cou['historicalReferenceScope']['unitCodes']
 assert a['mapId'] not in may['historicalReferenceScope']['unitCodes'].values() and a['mapId'] not in cou['historicalReferenceScope']['unitCodes'].values()
 assert all(q.get(k) is None for k in ('historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence','sameDayMayorVillageRecord'))
 assert all(isinstance(v,int) and v>=0 for _,v in q['votes']) and sum(v for _,v in q['votes'])==q['statistics']['valid_votes'] and q['statistics']['valid_votes']+q['statistics']['invalid_votes']==q['statistics']['ballots_cast']<=q['statistics']['registered_voters']
 mrows[mid]=[a['mapId'],u['townCode'],u['townOfficial'],u['nameOfficial'],u['nameOfficial'],cid]
 crows[cid]=[a['mapId'],u['townCode'],u['townOfficial'],q['nameOfficial'],u['nameOfficial'],mid]
 pairs.append({'mayorId':mid,'councilId':cid,'code':a['mapId'],'townCode':u['townCode'],'nameOfficial':u['nameOfficial'],'councilPrintedName':q['nameOfficial'],'originalReportingCode':u['archiveReportingKey'][2],'mayorVoteCells':len(u['votes']),'councilVoteCells':len(q['votes'])})
assert len(mrows)==len(crows)==len(set(x[0] for x in mrows.values()))==89
proof={'schemaVersion':1,'base':p['base'],'sourcePins':p['sourcePins'],'usedTownRosters':{k:p['usedTownRosters'][k] for k in s['townProof']},'geometryPath':s['geometryPath'],'geometrySha256':s['geometrySha256'],'historicalReferenceDate':'2011-01-01','exactElectionDayBoundary':False,'pairs':pairs,'files':{office:{'path':fn,'sourceSHA256':sha((R/fn).read_bytes()),'rows':len(q['units']),'baseStrict':len(q['historicalReferenceScope']['unitCodes']),'additionalStrict':len(maps),'mapRows':maps} for office,fn,q,maps in [('mayor',mfile,may,mrows),('council',cfile,cou,crows)]}}
proofpath='reports/research-handoffs/20261224-kaohsiung2006-stable-roster-maps/proof.json';b=(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode();path=O/proofpath;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b);ps=sha(b)
for office,fn,q,maps in [('mayor',mfile,may,mrows),('council',cfile,cou,crows)]:
 q['kaohsiung2006RosterReference']={'schemaVersion':1,'proofSHA256':ps,'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':maps}
 path=O/fn;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(q,ensure_ascii=False,separators=(',',':'))+'\n')
core=(R/'core.js').read_text()
table=json.dumps({'mayor':mrows,'council':crows},ensure_ascii=False,separators=(',',':'))
helper=f"""// 89 old Kaohsiung villages, separately corroborated by both same-day original ballots and all 13 RIS rosters.
const kaohsiung2006RosterPins=Object.freeze({table});
function kaohsiung2006RosterMatches(s,features){{
 const proof=s?.kaohsiung2006RosterReference,rows=kaohsiung2006RosterPins[s?.office],old=shardReferenceMatchesBase(s,features);
 if(!rows||s.year!==2006||s.electionDate!=='2006-12-09'||s.countyCode!=='64000'||s.county!=='高雄市'||s.ballot!=='regional'||s.nature!=='regular'||proof?.schemaVersion!==1||proof.proofSHA256!=='{ps}'||proof.date!=='2011-01-01'||proof.exactElectionDayBoundary!==false||JSON.stringify(proof.mapRows)!==JSON.stringify(rows)||old.size!==200)return old;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 const used=new Set([...old.values()].map(f=>f.id)),units=new Map(s.units.map(u=>[u.id,u])),extra=new Map();
 for(const [uid,[id,tc,town,printed,name,sameDayId]] of Object.entries(rows)){{const u=units.get(uid),f=byId.get(id);if(!u||u.unitType!=='village'||u.sourceCode!==null||u.county!==s.county||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==printed||!sameDayId||u.verification!=='source_and_parent_reconciled'||u.historicalHouseholdVillageCode||!f||!f.d||f.id!==id||f.county!==s.county||f.townId!==tc||f.townOfficial!==town||f.nameOfficial!==name||used.has(id)||old.has(uid))return old;extra.set(uid,f);used.add(id);}}
 return new Map([...old,...extra]);
}}
"""
marker='function shardReferenceMatches(s,features){';assert core.count(marker)==1
core=core.replace(marker,helper+marker+'if(s?.kaohsiung2006RosterReference)return kaohsiung2006RosterMatches(s,features);')
(O/'history-village-core.js').write_text(core)
print('proof',ps,'maps',len(mrows)+len(crows),'candidate votes',sum(x['mayorVoteCells']+x['councilVoteCells'] for x in pairs),'stats',len(pairs)*8)
