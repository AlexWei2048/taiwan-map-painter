import json,copy
from pathlib import Path as P
from opencc import OpenCC
cc=OpenCC('t2s')
root=P('expanded2');read=lambda p:json.load(open(p))
def dump(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
proof=read('lienchiang-preflight.json');d=read('09007-Dec2004.json');h=read('formal.json');main=read('expanded2/assets/village-elections/manifest.json');registry=read('expanded2/assets/village-geography.json')
co='09007';county='连江县';con=next(c for c in h['contests']if c['county_name']==county)
ca=sorted([x for x in h['candidacies']if x['contest_id']==con['contest_id']],key=lambda c:int(c['ballot_number']))
candidates=[dict(id=c['candidacy_id'],number=c['ballot_number'],name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],listBallot=False,contestId=con['contest_id'],gender=c.get('gender'),incumbent=c.get('incumbent_at_election')) for c in ca]
vers='atlas-segis-201101-2004-lienchiang-president-whole-group'
old=next(v for v in registry['versions']if v['version']==proof['sourceRegistryVersion'])
ver={**old,'version':vers,'displayDate':'2011-01（2004领导人连江整组合报历史参考）','electionScope':{'2004-03-20':{'president':['regional']}},'notes':'3月领导人原始票表与12月区域民代原报告名、乡镇、原报告代码和整组合报成员严格相符；2011参考非当届法定界。六村合报无可靠图形，仅展示整组票表。司法重验地方数据未取得。'}
registry['versions'].append(ver);dump(root/'assets/village-geography.json',registry)
refs={};combined={};units=[]
dd={u['id']:u for u in d['units']}
for k,x in proof['rows'].items():
 r=x['official'];o,t,l=r['archiveCode'];uid=f'{o[:2]}:{o[2:]}:00:{t}:{l}'
 prev=dd[x['decLegislativeId']];assert prev['nameOfficial']==r['name'] and prev['townOfficial']==r['townOfficial']
 u=dict(id=uid,county=county,countyOfficial='連江縣',countyCode=co,town=r['town'],townOfficial=r['townOfficial'],townCode=prev['townCode'],name=prev['name'],nameOfficial=r['name'],sourceCode=None,originalReportingCode=l,originalReportingKey=uid,cecDirectReportingKey=f'09:007:00:{k}',archiveReportingKey=uid,profileArchiveReportingKey=':'.join(r['profileArchiveCode']),districtCode='00',contestId=con['contest_id'],unitType=prev['unitType'],memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[ca[i]['candidacy_id'],r['votes'][i]]for i in range(2)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',tallyBasis='initial_opening_2004_03_20',referenceMemberNames=prev['referenceMemberNames'],sameYearLegislativeUnitId=prev['id'],nccuOriginalLabel=x['nccuOriginalLabel'])
 if prev['unitType']=='village':
  u['historicalHouseholdVillageCode']=prev['historicalHouseholdVillageCode'];refs[uid]=x['mapIds'][0]
 else:
  u['historicalHouseholdMemberCodes']=prev['historicalHouseholdMemberCodes']
  if x['mapIds']:combined[uid]=x['mapIds']
 units.append(u)
assert len(units)==8 and len(refs)==1 and len(combined)==6
import gzip
pub=json.load(gzip.open('proof-expanded.json.gz'))['sourcePins']
prov=[dict(url=z[1],sha256=z[2],access='record',delivery='official_direct_initial_vote')for z in pub['direct'] if z[0].startswith(co+'-')]
prov += [dict(url=z[1],sha256=z[2],access='record',delivery='fixed_original_CEC' if z[0].endswith('-mirror.csv')else 'TaiwanVotes_same_source')for z in pub['mirror'] if z[0].endswith('-mirror.csv')or z[0]==co+'-tv.csv']
prov += [dict(url=z[1],sha256=z[2],access='record',delivery='NCCU_mirror_initial_village')for z in pub['nccu']]
s=dict(schemaVersion=1,year=2004,nature='regular',electionDate='2004-03-20',office='president',ballot='regional',countyCode=co,county=county,mapRenderable=False,boundaryVersion=None,coverageScope='matsu2004_2012_verified_whole_group_reference',tallyBasis='initial_opening_2004_03_20',judicialRecountLowerLevelAvailable=False,candidates=candidates,units=units,coverage=dict(status='complete',includedOriginalUnits=8,excludedOriginalUnits=0,scope='3月原印8组完整；7原印多村合报不拆，仅6可整组参考；政大简写一成员名但六项值及全乡、全县对账。2011历史参考非当届法定界，未取得司法重验地方数据。'),historicalReferenceScope=dict(version=vers,date='2011-01-01',unitCodes=refs,combinedCodes=combined),provenance=prov,verification={'cec':{'status':'record','directOriginalCrosschecked':True,'version':'initial_opening_2004_03_20'},'taiwanVotes':{'status':'record','sameOriginalSourcePossible':True},'nccu':{'status':'record','wholeGroupLabelAdjudicated':True}})
dump(root/'assets/village-elections/2004-president-regional/09007.json',s)
D=next(x for x in main['datasets']if x['id']=='2004-president-regional');D['counties'].append(dict(code=co,name=county,file='assets/village-elections/2004-president-regional/09007.json',units=8,villages=1,combined=7,unresolved=0,towns=4));D['unitCount']+=8;D['candidateVoteCells']+=16;D['coverage']['includedCounties']=25;D['coverage']['scope']='2004-03-20中选会初始开票版本；320乡25县市部分原始村里及合报数据，连江7合报保留原单位。司法重验全国结果独立标注；未取得地方重验表。2011历史参考非当届法定边界。'
dump(root/'assets/village-elections/manifest.json',main)
# Exact code pin follows the same independently validated Dec whole-group logic, but is scoped only to March 2004.
p=root/'history-village-core.js';z=p.read_text();i=z.index('const matsuLaterSpec=Object.freeze(')+len('const matsuLaterSpec=Object.freeze(');j=z.index(');\n',i)
spec=json.loads(z[i:j]);assert '2004-president-regional'not in spec
spec['2004-president-regional']={'version':vers,'electionDate':'2004-03-20','rows':{u['id']:[u['townCode'],u['nameOfficial'],u['unitType'],u['originalReportingCode'],refs.get(u['id']),combined.get(u['id']),u['referenceMemberNames'],u.get('historicalHouseholdMemberCodes')or[u['historicalHouseholdVillageCode']]]for u in units},'counts':[8,1,6]}
p.write_text(z[:i]+json.dumps(spec,ensure_ascii=False,separators=(',',':'))+z[j:])
p=root/'history-villages.js';z=p.read_text().replace("s.coverageScope==='president2004_initial_three_source_towns'","(s.coverageScope==='president2004_initial_three_source_towns'||s.year===2004&&s.office==='president'&&s.countyCode==='09007'&&s.tallyBasis==='initial_opening_2004_03_20')");p.write_text(z)
