import json,hashlib,collections,copy
from pathlib import Path
p=Path(__file__).parent
def read(f):return json.loads((p/f).read_text())
def sha(f):return hashlib.sha256((p/f).read_bytes()).hexdigest()
def write(f,x):(p/f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
base=read('formal-subset.json')
paper=read('paper-replayed-groups.json')
prior=read('previous-legislative.json')
chief=read('previous-township.json')
cc=read('crosscheck-extract.json')
features=read('geometry.json')
assert sha('geometry.json')=='9ccd249742497dd5f4adfc930b47577a6001a804a400cac879768e5ccd4f55d1'
version='atlas-segis-201101-2002-lienchiang-local-corroborated'
url='https://client.matsu.idv.tw/literature/matsunews/2002_01.pdf'
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
raw=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
towns=['','南竿乡','北竿乡','莒光乡','东引乡']
newCodes={1:['09007010001'],2:['09007010002','09007010003'],3:['09007010004','09007010005','09007010006','09007010007','09007010008','09007010009']}
for i in range(4,9):
 u=prior['units'][i];newCodes[i]=u['historicalHouseholdMemberCodes']
bycode={f['id']:f for f in features}
for office in ['council','township']:
 prefix='chief-' if office=='township' else ''
 flat=[r for a in read(prefix+'tickets-T.json').values() for r in a]
 dflat=[r for a in read(prefix+'tickets-D.json').values() for r in a]
 pflat=[r for a in read(prefix+'profiles-D.json').values() for r in a]
 rows=paper[office];candidates=[];units=[];singles={};combined={}
 officialid='2002-'+office+':连江县:regional:'
 for j in range(1,5):
  cid=officialid+('第'+str(j)+'选举区' if office=='council' else towns[j])
  contest=next(x for x in base['contests'] if x['contest_id']==cid)
  cs=[x for x in base['candidacies'] if x['contest_id']==cid]
  for c in cs:
   x=dict(id=c['candidacy_id'],number=c['ballot_number'],name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],contestId=cid,gender=c['gender'],incumbent=c['incumbent_at_election'])
   if office=='council':x['districtCode']=str(j)
   candidates.append(x)
  rr=[r for r in rows if r['contest']==j]
  assert [sum(r['statistics'][k] for r in rr) for k in fields]==[contest[k] for k in fields]
  totals={str(c['ballot_number']):c['votes'] for c in cs}
  assert totals=={str(k):v for k,v in collections.Counter({k:sum(r['votes'].get(k,0) for r in rr) for k in totals}).items()}
  assert {str(x['cand_no']):x['ticket_num'] for x in dflat if int(x['dept_code'])==j}==totals
  dp=next(x for x in pflat if int(x['dept_code'])==j)
  dvals=[dp[k] for k in (['invalid_ticket','valid_ticket','votable_population','vote_ticket'] if office=='council' else raw)]
  assert dvals==[contest[k] for k in fields]
 for i,r in enumerate(rows,1):
  j=r['contest'];cid=officialid+('第'+str(j)+'选举区' if office=='council' else towns[j])
  matches=[x for x in flat if int(x['tbox_no'])==i]
  assert {str(x['cand_no']):x['ticket_num'] for x in matches}==r['votes']
  assert cc[office][i-1]['votes']==r['votes'] and cc[office][i-1]['statistics']==r['statistics']
  t=matches[0];uid=':'.join([t['prv_code'],t['city_code'],t['area_code'],t['dept_code'],t['li_code']])
  canon=r['nameOriginal'].replace('福澳村','福沃村').replace('后澳村','后沃村').replace('田澳村','田沃村')
  codes=newCodes[i];towncode='090070'+str(j)+'0'
  assert len(codes)==len(canon.split('、')) and all(c.startswith(towncode) for c in codes)
  simple=canon.translate(str.maketrans('壽復興仁愛馬維橋樂','寿复兴仁爱马维桥乐'))
  if i!=3:
   fs=[bycode[c] for c in codes]
   assert [f['nameOfficial'] for f in fs]==canon.split('、') and all(f['townOfficial']==r['town'] and f['townId']==towncode for f in fs)
   simple='、'.join(f['name'] for f in fs)
  item=dict(id=uid,county='连江县',countyOfficial='連江縣',countyCode='09007',town=towns[j],townOfficial=r['town'],townCode=towncode,name=simple,nameOfficial=canon,originalReportingName=r['nameOriginal'],originalRepresentativeLabel=cc[office][i-1]['label'],sourceCode=None,originalReportingCode=t['li_code'],originalReportingKey=uid if office=='council' else ':'.join([t['prv_code'],t['city_code'],t['dept_code'],t['li_code']]),districtCode=t['area_code'],contestId=cid,unitType=r['unitType'],memberSourceCodes=[],statistics=r['statistics'],votes=[[next(c['id'] for c in candidates if c['contestId']==cid and c['number']==k),v] for k,v in r['votes'].items()],sourceGrain='explicit_station_village_mapping',stationIds=[t['tbox_no']],sourceRows=[i],stationEvidence=[dict(id=t['tbox_no'],mappingSheetRow=i,sourceFile=url+'#page=50',sourceDate='2002-01-26',sourcePage=50,printedVillageScope=r['nameOriginal'])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',statisticsSource=url+'#page=52',invalidVotesBasis='printed')
  if i==1:item['historicalHouseholdVillageCode']=codes[0];singles[uid]=codes[0]
  else:
   item['historicalHouseholdMemberCodes']=codes
   if i!=3:combined[uid]=codes
  units.append(item)
 assert len(singles)==1 and len(combined)==6 and len(set(list(singles.values())+[k for v in combined.values() for k in v]))==16
 if office=='township':
  for old in chief['units']:
   new=next(u for u in units if u['id']==old['id'])
   assert new['statistics']==old['statistics'] and new['votes']==old['votes']
 provenance=[dict(url=url,sha256='a82a70e57101cefe2bbdf8b8293c273d0c1f873166b322a2630d82399270f7d7',access='record',delivery='official_election_day_scope_page50_and_result_page52')]
 for typ,file in [('tickets','tickets-T.json'),('tickets','tickets-D.json'),('profiles','profiles-D.json')]:
  grain=file.split('-')[1].split('.')[0]
  theme='D2/00/32b6dc971e2bcdd8d865fbb37c44012b' if office=='township' else 'T2/T1/8178fcf3d7aabd51203614f208b75031'
  key='04_002_00_000_0000' if office=='township' else '01_023_00_000_0000'
  provenance.append(dict(url=f'https://db.cec.gov.tw/static/elections/data/{typ}/ELC/{theme}/{grain}/{key}.json',sha256=sha(prefix+file),access='record',delivery='official_raw_replayed'))
 provenance.extend(prior['provenance'][-3:])
 shard=dict(schemaVersion=1,year=2002,nature='regular',electionDate='2002-01-26',office=office,ballot='regional',countyCode='09007',county='连江县',mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=singles,combinedCodes=combined),candidates=candidates,units=units,coverageScope='matsu2002_official_station_scope_corrected',coverage=dict(status='complete',includedOriginalUnits=8,excludedOriginalUnits=0,remainingTowns=[],individualVillages=1,combinedGroups=7,coveredVillages=22),provenance=provenance)
 write(office+'-candidate.json',shard)
 print(office,len(units),sum(len(u['votes']) for u in units),len(units)*4,len(singles),len(combined),'all parent rows exact')
