from pathlib import Path
import json,sys,collections as C,re
root,proof,out=map(Path,sys.argv[1:4]);out.mkdir(exist_ok=True)
read=lambda p:json.loads(p.read_text());at=lambda f:read(root/f)
a=at('assets/history-2022.json');t={c['contest_id']:c for c in a['contests']}
ca=C.defaultdict(dict)
for c in a['candidacies']:ca[c['contest_id']][c['ballot_number']]=c
raw=read(proof/'summary.json');rr={}
for b in ('regional','plains','mountain'):
 for c in sorted(k for k,v in raw[b].items() if k not in {'10002','10004','10008','10014','10015'} and not v['hold'] and not v['otherLimits']):
  src=raw[b][c];assert not src['hold'] and not src['otherLimits']
  docs=read(proof/f'{b}-{c}.json');roster={d:ca[cont] for d,cont,_,_ in src['districts']}
  city=src['county'];official=t[src['districts'][0][1]]['county_name_official']
  parent=at(f'assets/village-elections/2022-mayor-regional/{c}.json')
  identical={(u['townCode'],u['id'].split(':')[-1],u['nameOfficial']):u for u in parent['units']}
  cand=[]; rows=[]; held=[]
  for d,contest,n,ids in src['districts']:
   q=t[contest];assert q['electorate']==b and q['county_id']==c
   for n,v in roster[d].items():
    m=v['candidacy_id']; assert m in ids and v['contest_id']==contest
    cand.append(dict(id=m,candidacyRef=m,contestId=contest,districtCode=d,number=n,name=v['candidate_name'],nameOfficial=v['candidate_name_official'],party=v['party_name'],gender=v['gender'],incumbent=v['incumbent_at_election'],officialElected=v['elected_official'],listBallot=False))
  contests={d:contest for d,contest,_,_ in src['districts']}
  for u in docs:
   k=(u['townCode'],u['reportingCode'],u['nameOfficial']);m=identical.get(k);d=u['district']
   assert u['countyCode']==c and set(roster[d])==set(u['votes'])
   rawname=u['nameOfficial']; mul='、' in rawname
   if not m or m['unitType']!='village':held.append([u['id'],rawname,'unmatched_or_combined'])
   rows.append(dict(id=u['id'],county=city,countyOfficial=official,countyCode=c,town=u['town'],townOfficial=u['townOfficial'],townCode=u['townCode'],name=m['name'] if m else rawname,nameOfficial=rawname,sourceCode=m['sourceCode'] if m and m['unitType']=='village' else None,unitType=m['unitType'] if m else 'combined' if mul else 'unresolved',memberSourceCodes=m.get('memberSourceCodes',[m['sourceCode']] if m['unitType']=='village' and m['sourceCode'] else []) if m else [],districtCode=d,contestId=contests[d],originalReportingCode=u['reportingCode'],statistics=u['statistics'],votes=[[roster[d][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda z:int(z[0]))],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  assert len(rows)==src['units']
  payload=dict(schemaVersion=1,year=2022,nature='regular',electionDate='2022-11-26',office='council',ballot=b,countyCode=c,county=city,mapRenderable=False,candidates=cand,units=rows,provenance=[dict(url='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip',sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=k,sha256=v) for k,v in src['sourceHashes'].items()])],verification=dict(parentChecks=src['controls'],status='source_and_official_town_and_district_reconciled',townControl='published_taiwanvotes_derived_town_returns_are_not_independent',nccu='independent_village_original_unavailable_in_this_run'))
  (out/f'{b}-{c}.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n');rr[f'{b}-{c}']={'units':len(rows),'votes':sum(len(u['votes']) for u in rows),'statistics':4*len(rows),'controls':src['controls'],'heldReportingUnits':held}
(out/'scope.json').write_text(json.dumps(rr,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:sum(x[k] for x in rr.values()) for k in ['units','votes','statistics','controls']})
print('held group count',sum(len(r['heldReportingUnits']) for r in rr.values()))
