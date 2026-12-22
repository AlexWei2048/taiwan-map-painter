import csv,collections as C,json,glob,re,hashlib,gzip
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
src=Path(__file__).parent;root=Path('/tmp/islnext/main');out=src/'candidate';out.mkdir(exist_ok=True)
read=lambda p:json.loads(Path(p).read_text())
def write(p,x):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def rows(f):return ([v.strip().lstrip("'") for v in x] for x in csv.reader(open(src/('regional-'+f+'.csv'),encoding='utf-8-sig')))
def direct(kind,lv):return [x for f in src.glob(f'regional-*-{kind}-{lv}.json') for rr in read(f).values() for x in rr]
key=lambda x:tuple(x[f] for f in ['prv_code','city_code','area_code','dept_code','li_code'])
names={tuple(x[:5]):x[5] for x in rows('elbase')};cities={k[:2]:n for k,n in names.items() if k[2:]==('00','000','0000') and k[:2]!=('00','000')}
town={key(x)[:4]:x for x in direct('profiles','D')}
cityCodes=C.defaultdict(set)
for k,x in town.items():cityCodes[k[:2]].add(x['ris_prv_code']+x['ris_city_code'])
assert all(len(v)==1 for v in cityCodes.values());cityCodes={k:next(iter(v)) for k,v in cityCodes.items()}
P=direct('profiles','L');V=C.defaultdict(dict)
for x in direct('tickets','L'):
 k=key(x);no=str(x['cand_no']);assert no not in V[k];V[k][no]=x
meta=read(src/'regional-preflight.json');badTown={tuple(x[0][:4]) for x in meta['unitConflicts']};assert len(badTown)==7 and len(meta['unitConflicts'])==96
assert len(meta['candidateIssues'])==1 and meta['candidateIssues'][0][0]==['台北县','02','2'] and meta['candidateIssues'][0][1][0]=='劉ㄧ德'
form=read(root/'assets/history-legislative-2004.json');byid={x['candidacy_id']:x for x in form['candidacies']}
roster={tuple(k):byid[cid] for k,cid in meta['candidateGood']};a=meta['candidateIssues'][0][2];roster[('台北县','02','2')]=a
assert len(roster)==368 
geo=read(src/'map-preflight.json')
M=read(root/'assets/village-geography.json')
prior=next(x for x in M['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated')
dups=C.Counter((key(x)[:4],x['area_name']) for x in P)
data=C.defaultdict(list);cand=C.defaultdict(dict);mapcodes=C.defaultdict(dict);held=C.defaultdict(list)
for r in P:
 k=key(r);orig=':'.join(k);co=cityCodes[k[:2]];coO=cities[k[:2]];county=norm(coO);t=town[k[:4]];townO=names[k[:4]+('0000',)];tc=t['ris_prv_code']+t['ris_city_code']+t['ris_dept_code'];oldtc=tc
 if tc.endswith('000'):tc='source:'+':'.join(k[:2]+(k[3],))
 if k[:4] in badTown:
  held[co].append([orig,townO,r['area_name'],tc]);continue
 if norm(t['area_name'])!=norm(townO):assert (townO,t['area_name'])==('福興鄉','褔興鄉'),(k,t['area_name'],townO)
 original=r['area_name'];kind='combined' if '、' in original else 'unresolved' if dups[k[:4],original]>1 else 'village'
 stats={f:r[k2] for f,k2 in [('registered_voters','votable_population'),('ballots_cast','vote_ticket'),('valid_votes','valid_ticket'),('invalid_votes','invalid_ticket')]}
 votes=[]
 for n,z in sorted(V[k].items(),key=lambda x:int(x[0])):
  a=roster[(county,k[2],n)];cid=a['candidacy_id'];assert norm(z['cand_name']).replace('　','')==norm(a['candidate_name']) or (county,k[2],n,z['cand_name'],a['candidate_name']) in [('台北县','02','2','劉ㄧ德','刘一德'),('花莲县','01','3','傅崑萁','傅崐萁')],(county,k[2],n,z['cand_name'],a['candidate_name'])
  c=dict(id=cid,number=n,name=a['candidate_name'],nameOfficial=z['cand_name'],party=a['party_name'],candidacyRef=cid,officialElected=a['elected_official'],listBallot=False,districtCode=k[2],contestId=a['contest_id'],gender={'1':'男','2':'女'}.get(z['cand_sex']),incumbent={'Y':True,'N':False}.get(z['is_current']))
  if (county,k[2],n)==('台北县','02','2'):c.update(nameOfficial='劉一德',originalElectronicName=z['cand_name'],nameSource='CEC election bulletin 2004 Taipei County D2 p1 No.2')
  if (county,k[2],n)==('花莲县','01','3'):c.update(nameOfficial='傅崐萁',originalElectronicName=z['cand_name'],nameSource='CEC printed candidate roster original name; raw vote API variant retained')
  if cid in cand[co]:assert c==cand[co][cid]
  cand[co][cid]=c;votes.append([cid,z['ticket_num']])
 assert sum(v for _,v in votes)==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast'] and stats['ballots_cast']<=stats['registered_voters']
 rid=geo['matched'].get(orig)
 if rid:assert kind=='village' and rid.startswith(tc);mapcodes[co][orig]=rid
 u=dict(id=orig,county=county,countyOfficial=coO,countyCode=co,town=norm(townO),townOfficial=townO,townCode=tc,name=norm(original),nameOfficial=original,sourceCode=None,originalReportingCode=k[4],originalReportingKey=orig,districtCode=k[2],contestId=next(cand[co][i]['contestId'] for i,_ in votes),unitType=kind,memberSourceCodes=[],statistics=stats,votes=votes,sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
 if rid:u.update(historicalHouseholdVillageCode=rid,historicalHouseholdVillageCodeEvidence='RIS 2004-01 through 2008-12 13 original snapshots; same complete town roster, exact original code and name')
 if tc!=oldtc:u['originalCECRISTownCode']=oldtc
 if t['area_name']!=townO:u['sourceTownOfficial']=t['area_name']
 if kind=='unresolved':u['scopeNote']='中选会原表为两个同名分列，TaiwanVotes同名合计对账一致；保留原票不拆、不着色。'
 data[co].append(u)
v='atlas-segis-201101-2004-legislative-regional-corroborated'
d=dict(id='2004-legislative-regional',year=2004,office='legislative',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':25,'includedCounties':25,'scope':'原25县市，宜兰仅5乡镇93原单位；7乡镇144原单位暂隔离（96组票数统计不闭合）。全台2011-01历史参考，非当届法定范围。'})
scope={};summary={};pins={}
csvpins=read(src/'legislative-csv-pins.json');directpins=read(src/'direct-pins.json');tvpins=read(src/'tv-pins.json');rispins=read(src/'ris-pins.json');rosterpins=read(src/'roster-pins.json')
for co,units in sorted(data.items()):
 cnt=units[0]['county'];coO=units[0]['countyOfficial'];sub=''.join(next(k for k,c in cityCodes.items() if c==co));m=mapcodes[co];c=C.Counter(u['unitType'] for u in units)
 pr=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_village_and_town_scope') for x in directpins if x[0].startswith('regional-'+sub+'-')]
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='TaiwanVotes_same_source_crosscheck') for x in tvpins if x[0]=='regional-tv-'+coO+'.csv']
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='official_electronic_source_mirror_hash_pinned') for x in csvpins if x[0].startswith('regional-')]
 pr += [dict(url='https://vote.nccu.edu.tw/cec/B2004005.PDF',sha256=hashlib.sha256((src/'B2004005.PDF').read_bytes()).hexdigest(),access='record',delivery='NCCU_county_party_totals_corroboration')]
 pr += [dict(url=x[1],sha256=x[3],access='record',delivery='official_historical_RIS_village_registry_'+x[0]) for x in rispins]
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='official_candidate_roster_and_bulletin') for x in rosterpins if co in ['10001','10003','10006','10015']]
 assert len(pr)>=22,(co,len(pr))
 fn=f'assets/village-elections/2004-legislative-regional/{co}.json'
 s=dict(schemaVersion=1,year=2004,nature='regular',electionDate='2004-12-11',office='legislative',ballot='regional',countyCode=co,county=cnt,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=v,date='2011-01-01',unitCodes=m),candidates=list(cand[co].values()),units=units,provenance=pr,verification={'cec':{'status':'record','directOriginalCrosschecked':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'county_totals_corroborated_with_documented_conflicts'},'decision':'CEC原村里票/统计与固定原档逐项一致，TV同名分列合计一致；政大B2004005误将桃园台湾慧行志工党820票置于台中县，候选名册支持桃园原值。全台2004至2008官方代码表逐版筛选，复用经证据核验2011-01历史参考图，不是投票日法定界。'})
 if co=='10002':
  assert len(units)==93 and len(held[co])==144
  s.update(coverageScope='yl2004_regional_five_towns_verified_partial',coverage={'status':'partial','includedOriginalUnits':93,'excludedOriginalUnits':144,'excludedConflictUnits':96,'remainingTowns':sorted({x[1] for x in held[co]})})
 write(out/fn,s)
 n=sum(len(u['votes']) for u in units)
 d['counties'].append(dict(code=co,name=cnt,file=fn,units=len(units),villages=c['village'],combined=c['combined'],unresolved=c['unresolved'],towns=len({u['townCode'] for u in units})))
 d['unitCount']+=len(units);d['candidateVoteCells']+=n
 pins[co]={'county':cnt,'rows':len(units),'n':len(m),'file':prior['countyFiles'].get(co) if m else None,'hash':prior['renderSHA256ByCounty'].get(co) if m else None}
 scope[co]={u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['unitType'],u['districtCode'],u['contestId'],m.get(u['id'])] for u in units}
 summary[co]={'units':len(units),'votes':n,'stats':4*len(units),'maps':len(m),'combined':c['combined'],'unresolved':c['unresolved']}
write(out/'manifest-addition.json',d);write(out/'registry-pins.json',pins);write(out/'summary.json',summary);write(out/'held-scope.json',held)
(out/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print({k:sum(x[k] for x in summary.values()) for k in ['units','votes','stats','maps','combined','unresolved']})
