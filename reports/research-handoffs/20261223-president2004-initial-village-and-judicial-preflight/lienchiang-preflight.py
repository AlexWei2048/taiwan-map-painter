import json,collections as C,hashlib,csv
read=lambda p:json.load(open(p));q=read('verified-archive.json')['09007'];assert q['acceptedUnits']==q['rawUnits']==8 and q['heldOriginalUnits']==0
n=lambda s:s.replace('臺','台').strip();v=C.defaultdict(dict);ss={}
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮區']),n(r['里']);a=r['里_得票數']
 if a and k[2] and k[0]=='連江縣':v[k][int(r['號次'])]=int(a)
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 k=n(r['縣市']),n(r['鄉鎮']),n(r['里']);a=[r[x]for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if k[0]=='連江縣' and all(x.isdigit()for x in a):ss[k]=list(map(int,a))
d=read('09007-Dec2004.json');reg=read('registry.json');ver=next(x for x in reg['versions']if x['version']==d['historicalReferenceScope']['version']);geo=open('09007-combined-geo.json','rb').read();assert hashlib.sha256(geo).hexdigest()==ver['renderSHA256ByCounty']['09007'];fm={f['id']:f for f in json.loads(geo)}
idx={u['originalReportingCode']:u for u in d['units']};m=d['historicalReferenceScope'];rows={};seen=set();allids=set()
for k,r in q['rows'].items():
 town='連江縣'+r['townOfficial'];matches=[a for a,vv in v.items()if a[:2]==('連江縣',town) and vv=={1:r['votes'][0],2:r['votes'][1]} and ss.get(a)==r['stats']]
 assert len(matches)==1 and matches[0] not in seen;seen.add(matches[0]);members=r['name'].split('、');assert matches[0][2][len(town):] in members
 u=idx[r['archiveCode'][2]];assert u['nameOfficial']==r['name'] and u['townOfficial']==r['townOfficial'] and u['unitType']==('combined'if len(members)>1 else 'village')
 ids=[m['unitCodes'][u['id']]] if u['id']in m['unitCodes']else m['combinedCodes'].get(u['id'],[])
 if ids:
  assert len(ids)==len(members);assert all(fm[i]['townOfficial']==r['townOfficial'] and fm[i]['d'] for i in ids)
  # Same already-admitted Dec reference uses official orthographic alias 板里／坂里.
  assert {fm[i]['nameOfficial'].replace('坂里村','板里村')for i in ids}==set(members)
  assert not set(ids)&allids;allids.update(ids)
 rows[k]={'official':r,'nccuOriginalLabel':matches[0][2],'wholeGroupMembers':members,'decLegislativeId':u['id'],'mapIds':ids}
assert len(allids)==16
h=read('formal.json');co='连江县';stats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];count=0
for town in set(x['official']['town']for x in rows.values())|{''}:
 a=[x['official']for x in rows.values()if not town or x['official']['town']==town];p=next(x for x in (h['townProfiles']if town else h['contests'])if ((x.get('county')==co and x.get('town')==town)if town else x.get('county_name')==co));t=[x for x in h['rows']if x['county']==co and x['town']==town and x['level']==('town'if town else 'county')]
 assert [sum(x['stats'][i]for x in a)for i in range(4)]==[p[k]for k in stats]
 assert [sum(x['votes'][i]for x in a)for i in range(2)]==[next(x['votes']for x in t if x['number']==str(i))for i in (1,2)];count+=6
assert count==30
res={'status':'preflight_not_admitted','scope':'2004-03-20 presidential original whole village reporting groups, no judicial redistribution. Official direct, CEC fixed and TV exact; NCCU copies one member label but unique all-six figures match, same-year December report independently preserves whole original members. No group split. One six-village group table-only because no reliable geometry.','sourceRegistryVersion':ver['version'],'referenceFile':ver['countyFiles']['09007'],'referenceSHA256':ver['renderSHA256ByCounty']['09007'],'date':ver['date'],'exactElectionDayBoundary':False,'rows':rows,'knownVotes':16,'knownStats':32,'parentChecks':count,'referenceUnits':sum(bool(x['mapIds'])for x in rows.values()),'referenceShapes':len(allids)}
json.dump(res,open('lienchiang-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
print({k:v for k,v in res.items()if k!='rows'})
