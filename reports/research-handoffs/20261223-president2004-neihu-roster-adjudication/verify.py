import json,csv,gzip,hashlib,pathlib,collections
root=pathlib.Path('/tmp/data-next');mroot=pathlib.Path('/tmp/mapnext')
proof=json.load(gzip.open(root/'president2004-proof.gz','rt'))
sha=lambda b:hashlib.sha256(b).hexdigest()
p=proof['sourcePins'];pins=[x for x in p['direct'] if x[0].startswith('63000-')]+[x for x in p['mirror'] if x[0].startswith('el') or x[0]=='63000-tv.csv']+p['nccu']
for n,url,h,z in pins:assert sha((root/n).read_bytes())==h
S=json.load(open(root/'63000-profiles-L.json'))['63_000_00_100_0000'];T=json.load(open(root/'63000-tickets-L.json'))['63_000_00_100_0000'];P=json.load(open(root/'63000-profiles-D.json'))['63_000_00_000_0000'];Q=json.load(open(root/'63000-tickets-D.json'))['63_000_00_000_0000']
v=collections.defaultdict(lambda:collections.defaultdict(set))
for t in T:v[t['li_code']][t['cand_no']].add(t['ticket_num'])
assert len(v)==37 and len(S)==37 and all(len(x)==2 and all(len(y)==1 for y in x.values()) for x in v.values())
elbase={tuple(x[:5]):x[5] for x in csv.reader(open(root/'elbase-mirror.csv',encoding='utf-8-sig'))}
elctks=collections.defaultdict(dict)
for x in csv.reader(open(root/'elctks-mirror.csv',encoding='utf-8-sig')):
 if x[:4]==['01','000','00','008'] and x[4]!='0000' and x[5]=='0':elctks[x[4]][int(x[6])]=int(x[7])
elprof={}
for x in csv.reader(open(root/'elprof-mirror.csv',encoding='utf-8-sig')):
 if x[:4]==['01','000','00','008'] and x[4]!='0000' and x[5]=='0':elprof[x[4]]=[int(x[i]) for i in [9,8,6,7]]
nv=collections.defaultdict(dict)
for x in csv.DictReader(open(root/'nccu-votes.csv',encoding='utf-8-sig')):
 if x['鄉鎮區'].replace('臺','台')=='台北市內湖區':nv[x['里'].replace('臺北市內湖區','').replace('台北市內湖區','')][int(x['號次'])]=int(x['里_得票數'])
ns={}
for x in csv.DictReader(open(root/'nccu-stats.csv',encoding='utf-8-sig')):
 if x['鄉鎮'].replace('臺','台')=='台北市內湖區':
  name=x['里'].replace('臺北市內湖區','').replace('台北市內湖區','');assert name not in ns
  ns[name]=[int(x['里_'+k]) for k in ['選舉人數','投票數','有效票數','無效票數']]
tv=collections.defaultdict(dict)
for x in csv.DictReader(open(root/'63000-tv.csv',encoding='utf-8-sig')):
 if x['鄉鎮市區']=='內湖區':tv[x['村里']][int(x['號次'])]=int(x['得票數'])
dec=json.load(open(mroot/'2004-legislative-regional.json'));assembly=json.load(open(mroot/'2005-national-assembly-party.json'))
bydec={int(x['originalReportingCode']):x for x in dec['units'] if x['townCode']=='63000100'};byasm={int(x['originalReportingCode']):x for x in assembly['units'] if x['townCode']=='63000100'};assert len(bydec)==len(byasm)==37
rs={};rawTotals=collections.defaultdict(lambda:[0,0]);sums=[0]*6
for x in S:
 k=x['li_code'];a=bydec[int(k)-160];b=byasm[int(k)-160];name=a['nameOfficial'];assert name==b['nameOfficial']
 votes=[next(iter(v[k][i])) for i in (1,2)];stats=[x['votable_population'],x['vote_ticket'],x['valid_ticket'],x['invalid_ticket']]
 assert elbase[('01','000','00','008',k)]==x['area_name'];assert votes==[elctks[k][i] for i in (1,2)];assert stats==elprof[k];assert votes==[nv[name][i] for i in (1,2)] and stats==ns[name]
 rawTotals[x['area_name']]=[n+m for n,m in zip(rawTotals[x['area_name']],votes)];sums=[n+m for n,m in zip(sums,votes+stats)]
 rs['100:'+k]={'key':['100',k],'name':name,'originalCECName':x['area_name'],'townOfficial':'內湖區','town':'内湖区','archiveCode':['01000','008',k],'profileArchiveCode':['01000','008',k],'risTownCode':'63000100','stats':stats,'votes':votes,'sameYearRosterUnitId':a['id'],'sameYearRosterCode':a['originalReportingCode'],'nextYearRosterUnitId':b['id'],'nextYearRosterCode':b['originalReportingCode'],'nccuName':name,'codeOffset':160,'originalNameAdjudicated':x['area_name']!=name}
assert set(rawTotals)==set(tv) and all(rawTotals[k]==[tv[k][i] for i in (1,2)] for k in tv)
parent=next(x for x in P if x['dept_code']=='100');cv={x['cand_no']:x['ticket_num'] for x in Q if x['dept_code']=='100'};assert sums==[cv[1],cv[2],parent['votable_population'],parent['vote_ticket'],parent['valid_ticket'],parent['invalid_ticket']]
assert len(rs)==37 and sum(x['originalNameAdjudicated'] for x in rs.values())==6
p2={'date':'2004-03-20','scope':'臺北市內湖區原開票整里三源裁定；6個連續里名標籤錯移，非改票或拆票；以同年12月及次年5月官方完整名冊同一37條連續代碼偏移160，雙重獨立政大六值逐項確證，CEC原電子與原鏡像同一錯移，TaiwanVotes原地名合併兩條東湖里；原始值及異名保留；司法下級票未取得。','sourcePins':pins,'official2010RosterEvidence':'https://nhdo.gov.taipei/cp.aspx?n=EA51ABC8757C9659','rosterPin':{'2004LegislativeSHA256':sha((mroot/'2004-legislative-regional.json').read_bytes()),'2005AssemblySHA256':sha((mroot/'2005-national-assembly-party.json').read_bytes())},'rows':rs,'count':37,'adjudicatedLabelCount':6,'sixFieldChecks':222,'parent':sums,'taiwanVotesDuplicateRawGroup':'東湖里','taiwanVotesDuplicateRawGroupVotes':rawTotals['東湖里'],'unchangedAllVotes':True,'noJudicialLocal':True}
(root/'neihu-proof.json').write_text(json.dumps(p2,ensure_ascii=False,indent=2)+'\n')
print(len(rs),sums, 'CEC labels corrected', [ (x['key'][1],x['originalCECName'],x['name']) for x in rs.values() if x['originalNameAdjudicated']])
