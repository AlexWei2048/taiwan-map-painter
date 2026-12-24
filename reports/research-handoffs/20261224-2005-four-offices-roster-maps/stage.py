import json,pathlib,hashlib,re,collections
root=pathlib.Path('.');out=root/'candidate';out.mkdir(exist_ok=True);s=json.load(open('screen2005.json'));r=json.load(open('roster.json'))
core=(root/'core.js').read_text();P={}
for name in ['mayor2005Reference','assembly2005Reference','council2005Pins','earlyTownshipPins']:
 m=re.search(r'const '+name+r'=Object.freeze\((\{[^\n]+\})\);',core);assert m;P[name]=json.loads(m[1])
proof={'base':'980f10983cccfe5e7fe8035e55b25e08595efe23','sourceRoster':'reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json','rosterSha256':hashlib.sha256((root/'roster.json').read_bytes()).hexdigest(),'sourceSnapshotCount':13,'exactElectionDayBoundary':False,'historicalReferenceDate':'2011-01-01','files':{},'summary':{}}
for path,x in s.items():
 p=pathlib.Path(path);d=json.load(open(p)); before=json.loads(json.dumps(d));c=d['countyCode'];office=d['office'];pins={'mayor':P['mayor2005Reference'],'national-assembly':P['assembly2005Reference'],'council':P['council2005Pins']['counties'],'township':P['earlyTownshipPins']['2005']['counties']}[office];pin=pins[c]
 gpath=root/pin['file'];f={k['id']:k for k in json.load(open(gpath))};assert hashlib.sha256(gpath.read_bytes()).hexdigest()==pin['hash']==x['geometrySha256'];maps=d['historicalReferenceScope']['unitCodes'];assert pin['n']==len(maps)==x['priorReferenceCount'];add={};votes=0;stats=0
 for u in d['units']:
  a=x['additions'].get(u['id']);
  if not a:continue
  code=a['mapId'];g=f[code]
  if g.get('county')!=u['county'] or (g.get('town')!=u['town'] if office=='mayor' else g.get('townOfficial')!=u['townOfficial']) or not g.get('d'):continue
  assert u['id'] not in maps and code not in maps.values() and u.get('historicalHouseholdVillageCode') in (None,code)
  u['historicalHouseholdVillageCode']=code;u['historicalHouseholdVillageCodeEvidence']='2004年1月–2008年12月13版官方RIS完整乡镇原始字节名册，2005当届原票整乡单村名及数量闭合，原乡镇和村名、2011参考图形编号精确一致；仅历史参考，不认定投票日法定边界。'
  maps[u['id']]=code;add[u['id']]=a;votes+=a['voteCells'];stats+=4
 if not add:continue
 for u,v in zip(d['units'],before['units']):
  if u['id'] in add:
   q=dict(u);q.pop('historicalHouseholdVillageCode',None);q.pop('historicalHouseholdVillageCodeEvidence',None)
   old=dict(v);old.pop('historicalHouseholdVillageCode',None);old.pop('historicalHouseholdVillageCodeEvidence',None);assert q==old
  else:assert u==v
 assert len(set(maps.values()))==len(maps); pin['n']=len(maps);pout=out/p;pout.parent.mkdir(parents=True,exist_ok=True);pout.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
 proof['files'][path]={**{k:v for k,v in x.items() if k!='additions'},'newCount':len(add),'referenceCountAfter':len(maps),'existingVoteCells':votes,'existingStatisticsFields':stats,'additions':add}
 summary=proof['summary'].setdefault(office,collections.Counter());summary.update({'maps':len(add),'files':1,'existingVoteCells':votes,'existingStatisticsFields':stats})
for name,pins in P.items():
 core=re.sub(r'(const '+name+r'=Object.freeze\()\{[^\n]+\}(\);)',lambda m:m[1]+json.dumps(pins,ensure_ascii=False,separators=(',',':'))+m[2],core,count=1)
(out/'history-village-core.js').write_text(core)
path=out/'reports/research-handoffs/20261224-2005-four-offices-roster-maps/proof.json';path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps(proof['summary'],ensure_ascii=False))
