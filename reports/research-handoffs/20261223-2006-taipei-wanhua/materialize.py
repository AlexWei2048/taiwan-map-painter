import json,csv,collections,hashlib,gzip,copy,sys
from pathlib import Path
R=Path(sys.argv[1]); D=Path(sys.argv[2]); 
load=lambda p:json.loads(p.read_bytes()); digest=lambda b:hashlib.sha256(b).hexdigest()
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def csvrows(n):return list(csv.reader(open(D/n,encoding='utf-8-sig')))
path=R/'assets/village-elections/2006-mayor-regional/63000.json';a=load(path); old=copy.deepcopy(a['units']); assert len(old)==413 
other=load(R/'assets/village-elections/2006-council-regional/63000.json'); ov={u['originalReportingCode']:u for u in other['units'] if u['townOfficial']=='萬華區'}
m=other['taipeiPre2010ReferenceSupplement']['unitCodes'];assert len(ov)==36
pins={}
for p in a['provenance']:
 if p['id']=='taiwanvotes':continue
 b=(D/p['id']).read_bytes();assert digest(b)==p['sha256'];pins[p['id']]={'url':p['url'],'sha256':p['sha256'],'bytes':len(b)}
t=load(D/'cec-village-direct')['01_000_00_010_0000'];p=load(D/'2006-01-profiles-L')['01_000_00_010_0000']
srckeys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']; keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
T=collections.defaultdict(dict); names={}
for x in t:
 assert x['tbox_no']=='0000' and x['ris_dept_code']=='070';k=x['li_code'];assert x['cand_no'] not in T[k];T[k][x['cand_no']]=x['ticket_num'];names[k]=x['area_name']
P={x['li_code']:x for x in p};assert len(P)==len(T)==36 and set(T)==set(P)==set(ov)=={str(i).zfill(4) for i in range(322,358)}
A={x[4]:x[5].strip() for x in csvrows('2006-elbase') if x[:4]==['01','000','00','010'] and x[4]!='0000'}
AT=collections.defaultdict(dict)
for x in csvrows('2006-elctks'):
 if x[:4]==['01','000','01','010'] and x[4]!='0000' and x[5]=='0':AT[x[4]][int(x[6])]=int(x[7])
AP={x[4]:[int(x[9]),int(x[8]),int(x[6]),int(x[7])] for x in csvrows('2006-elprof') if x[:4]==['01','000','01','010'] and x[4]!='0000' and x[5]=='0'}
N=collections.defaultdict(dict);NV={}
for r in csv.DictReader(open(D/'2006-台北-votes',encoding='utf-8-sig')):
 if r['鄉鎮區']=='臺北市萬華區':N[r['里'][6:]][int(r['號次'])]=int(r['里_得票數'])
for r in csv.DictReader(open(D/'2006-台北-stats',encoding='utf-8-sig')):
 if r['鄉鎮']=='臺北市萬華區':NV[r['里'][6:]]=list(map(int,[r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]))
assert len(N)==len(NV)==36
rows=[]; new=[]; links={}; total=[0]*10
for k in sorted(T):
 name=names[k];v=T[k];s=[P[k][x] for x in srckeys];assert A[k]==P[k]['area_name']==name==ov[k]['nameOfficial'];assert v==AT[k] and s==AP[k]
 nn='糖部里' if k=='0334' else name
 assert N[nn]==v and NV[nn]==s and [n for n in N if N[n]==v and NV[n]==s]==[nn];assert s[0]>=s[1]==s[2]+s[3] and sum(v.values())==s[2] and sorted(v)==list(range(1,7))
 uid='2006:city-mayor:01:010:'+k; row=copy.deepcopy(old[0])
 for f in ['historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence']:row.pop(f,None)
 row.update(id=uid,town='万华区',townOfficial='萬華區',townCode='63000070',name=ov[k]['name'],nameOfficial=name,archiveReportingKey=['01','010',k],statistics=dict(zip(keys,s)),votes=[[a['candidates'][j-1]['id'],v[j]]for j in range(1,7)])
 if nn!=name:row['sourceNameAdjudication']={'cecOriginal':name,'nccuVariant':nn,'sameDayCouncilOfficial':ov[k]['nameOfficial'],'decision':'原CEC票表、原始归档与同日议员名册同字；政大异体转录十个原始数值全同，保留原正式名称。'}
 new.append(row);links[uid]=m[ov[k]['id']]
 rows.append({'id':uid,'code':k,'nameOfficial':name,'nccuName':nn,'votes':[v[j] for j in range(1,7)],'statistics':s,'councilUnit':ov[k]['id'],'mapId':links[uid]})
 total=[x+y for x,y in zip(total,[v[j] for j in range(1,7)]+s)]
dt=[x for x in load(D/'2006-01-tickets-D')['01_000_00_000_0000'] if x['dept_code']=='010'];dp=next(x for x in load(D/'2006-01-profiles-D')['01_000_00_000_0000'] if x['dept_code']=='010')
assert total==[x['ticket_num'] for x in sorted(dt,key=lambda x:x['cand_no'])]+[dp[x] for x in srckeys]
formal=load(D/'history-local-2006.json');ft=[x for x in formal['rows'] if x['type']=='mayor' and x['county']=='台北市' and x.get('town')=='万华区'];fp=next(x for x in formal['townProfiles'] if x['office']=='mayor' and x['county']=='台北市' and x['town']=='万华区')
assert total==[x['votes'] for x in sorted(ft,key=lambda x:int(x['number']))]+[fp[x]for x in keys]
a['units']+=new; assert a['units'][:413]==old
city=[sum(u['votes'][j][1] for u in a['units']) for j in range(6)]+[sum(u['statistics'][k] for u in a['units'])for k in keys]
fc=next(x for x in formal['contests'] if x['contest_id']==a['candidates'][0]['contestId']); assert city[6:]==[fc[k]for k in keys]
assert city[:6]==[7795,3372,525869,53281,692085,3687]
a['coverage']={'status':'complete','includedOriginalUnits':449,'remainingTowns':[]}
a['taipeiPre2010ReferenceSupplement']['unitCodes'].update(links)
a['verification']['wanhuaSupplement']={'cec':'record','nccu':'record','taiwanvotes':'unavailable_HTTP_403_for_new_36; previous_413_retained','decision':'原CEC直接、归档与政大36原组全部360个数值一致；唯一糖廍里／糖部里异体由同日原官方名册定位。区及全市父项闭合；参考图非当届法定界。','proof':'reports/research-handoffs/20261223-2006-taipei-wanhua/proof.json'}
dump(path,a)
mp=R/'assets/village-elections/manifest.json';M=load(mp);x=next(x for x in M['datasets'] if x['id']=='2006-mayor-regional');x['unitCount']+=36;x['candidateVoteCells']+=216; x['counties'][0].update(units=449,villages=449,towns=12);dump(mp,M)
pr=R/'reports/research-handoffs/20261223-taipei-pre2010-reference-supplement/proof.json';g=load(pr);z=g['datasets']['2006-mayor-regional'];z.update(units=449,mapCount=260,missingTown=None,unitsSHA256=digest(json.dumps(a['units'],ensure_ascii=False,separators=(',',':')).encode()));z['links'].update(links);g['totalNewReference']+=36;g['positive']+=36;dump(pr,g)
pp=R/'reports/research-handoffs/20261223-2006-taipei-wanhua/proof.json';dump(pp,{'date':'2006-12-09','sourcePins':pins,'taiwanVotesStatus':'unavailable HTTP 403 in this run; original 413 previously matched; no fabricated comparison','scope':'萬華區 original CEC direct and archive, independent NCCU names/numbers, same-day council official roster','rows':rows,'parent':total,'city':city,'formalParentSHA256':digest((D/'history-local-2006.json').read_bytes()),'original413SHA256':digest(json.dumps(old,ensure_ascii=False,separators=(',',':')).encode()),'sameDayCouncilUnitCount':36,'maps':36,'legalBoundary':False})
p=R/'history-village-core.js';s=p.read_text();oldpin='"2006-mayor-regional":{"units":413,"old":182,"mapCount":224,"date":"2006-12-09","scope":"early_city_mayor_official_checked_towns","oldVersion":"atlas-segis-201101-2006-city-mayor-corroborated","aliasKeys":["63000040|恒安里"],"missingTown":"63000070"}';assert s.count(oldpin)==1;s=s.replace(oldpin,oldpin.replace('"units":413','"units":449').replace('"mapCount":224','"mapCount":260').replace('"missingTown":"63000070"','"missingTown":null'));p.write_text(s)
p=R/"history-village-core.js";s=p.read_text();a="\"63000\":{\"county\":\"台北市\",\"rows\":413,\"n\":182,";assert s.count(a)==1;p.write_text(s.replace(a,a.replace("413","449")))
print('rows',len(new),'parent',total,'city',city,'links',len(links),'total map',g['totalNewReference'],g['positive'])
