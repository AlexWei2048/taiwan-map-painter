import csv,json,collections as C,hashlib,re,subprocess,unicodedata
from pathlib import Path
import gzip
for packed in Path('.').glob('*.gz'):
 f=Path(str(packed)[:-3]);
 if not f.exists():f.write_bytes(gzip.decompress(packed.read_bytes()))
K=Path('../chiayi2014-council');J=lambda p:json.load(open(p));H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest();nums=lambda s:int(s.replace(',',''));norm=lambda s:unicodedata.normalize('NFKC',s)
S=J(K/'formal.json');T=J(K/'council-town.json');P=J(K/'council-profiles.json');N=J('nccu-archive-extract.json')
def flatten(p):return [x for rr in J(p).values() for x in rr]
def pdf(p,f,l):return subprocess.check_output(['pdftotext','-f',str(f),'-l',str(l),'-layout',str(p),'-'],text=True)
fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];rawfs=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];towns={u['townOfficial']:u['town'] for u in J('regional-village.json')['units']}
ids={d:('2014-council:彰化县:'+('regional' if d<9 else 'plains')+':第'+str(d)+'选举区') for d in range(1,10)}
cs={x['candidacy_id']:x for x in S['candidacies'] if x['contest_id'] in ids.values()};ds={x['contest_id']:x for x in S['contests'] if x['contest_id'] in ids.values()};assert len(cs)==88 and len(ds)==9
assert H(K/'nccu.pdf')=='58308af946453632b98516a48c50df9951fccbeecac142f1df987c5c56b234a6' and H(K/'gazette.pdf')=='b8e6a3ad194dd506e50596fa2dc6ffd6b6a078294a14356ee75f212d157575d0'
pg=norm(pdf(K/'gazette.pdf',16,18));pg=pg[pg.index('(三) 彰化縣'):pg.index('(四) 南投縣')]
winners=[]
for l in pg.splitlines():
 m=re.search(r'(第\s*(\d+)\s*選舉區\s+)?(\S+)\s+([男女女])\s+([\d.]+)\s+(\S+)\s+([\d,]+)\s*$',l)
 if m:winners.append([norm(m[3]),norm(m[4]),m[5],norm(m[6]),nums(m[7])])
assert len(winners)==54
wm={r[0]:r for r in winners};assert len(wm)==54
mark=lambda x:str(x).strip() in ['*','!'];nop=lambda p:'無' if p=='無黨籍及未經政黨推薦' else p
nrmap={x['id']:x['expected'] for x in N['result']['records']};assert len(nrmap)==88 and N['result']['recordsMatch'] and not N['result']['mismatches']
arch={x['contest_id']:x for x in T['contests'] if x['contest_id'] in ids.values()};profiles={x['contest_id']:x for x in P['contests'] if x['contest_id'] in ids.values()}
candidate=[];contest=[];townRows=[];townStats=[];party=C.Counter();aliases=[];villages=[];sources={};urls=J('urls.json')
for ballot,expected in [('regional',[85,8,6767,589]),('plains',[3,1,1767,589])]:
 V=J(ballot+'-village.json');A=flatten(ballot+'-A-tickets.json');Q=flatten(ballot+'-A-profiles.json');D=flatten(ballot+'-L-tickets.json');E=flatten(ballot+'-L-profiles.json');assert [len(A),len(Q),len(D),len(E)]==expected
 for f in ['L-tickets.json','L-profiles.json','tv.csv']:
  k='tickets/' if f=='L-tickets.json' else 'profiles/' if f=='L-profiles.json' else 'taiwanvotes'
  fn=ballot+'-'+f;assert H(fn)==next(x['sha256'] for x in V['provenance'] if k in x['url'])
 for f in ['A-tickets.json','A-profiles.json','L-tickets.json','L-profiles.json','tv.csv']:
  fn=ballot+'-'+f;sources[fn]={'url':urls[fn],'sha256':H(fn),'bytes':Path(fn).stat().st_size}
 tv=list(csv.DictReader(open(ballot+'-tv.csv',encoding='utf-8-sig')));assert len(tv)==len(D)
 tvg=C.Counter();tvv={}
 for r in tv:
  d=int(re.search(r'第0*(\d+)選區',r['選區'])[1]);n=int(r['號次']);k=(d,r['鄉鎮市區'],r['村里'],n);assert k not in tvv;tvv[k]=int(r['得票數']);tvg[d,r['鄉鎮市區'],n]+=int(r['得票數']);c=cs[ids[d]+':'+str(n)]
  assert [norm(r['候選人']),r['政黨'],mark(r['當選註記'])]==[norm(c['candidate_name_official']),c['party_name_official'],c['elected_official']],(r,c)
  if r['候選人']!=c['candidate_name_official']:aliases.append([r['候選人'],c['candidate_name_official']])
 pkeys=lambda r:(r['prv_code'],r['city_code'],r['area_code'],r['dept_code'],r['li_code'])
 vm={tuple(u['id'].split(':')):u for u in V['units']};assert len(vm)==589
 vd={pkeys(x)+(int(x['cand_no']),):x for x in D};ve={pkeys(x):x for x in E};assert len(vd)==len(D) and len(ve)==len(E)
 voteAgg=C.Counter();statAgg=C.defaultdict(lambda:[0]*4);townVote=C.Counter();townStat=C.defaultdict(lambda:[0]*4)
 for key,u in vm.items():
  d=int(key[2]);cnum=sum(x['contest_id']==ids[d] for x in cs.values());st=[ve[key][f] for f in rawfs];town=u['townOfficial']
  assert st==[u['statistics'][f] for f in fs] and ve[key]['area_name']==u['nameOfficial']
  vv=[]
  for n in range(1,cnum+1):
   x=vd[key+(n,)];c=cs[ids[d]+':'+str(n)];v=x['ticket_num'];vv.append(v);voteAgg[d,n]+=v;townVote[d,town,n]+=v
   assert [norm(x['cand_name']),x['party_name'],x['cand_sex']=='1',x['is_current']=='Y',mark(x['is_victor']),int(x['cand_birthyear'])]==[norm(c['candidate_name_official']),c['party_name_official'],c['gender']=='男',c['incumbent_at_election'],c['elected_official'],c['birth_year']]
   tvname=u['nameOfficial']
   if u['id'] in ['10:007:01:010:0002','10:007:01:010:0030','10:007:01:010:0059','10:007:05:140:0003','10:007:05:140:0010','10:007:08:230:0013','10:007:09:010:0002','10:007:09:010:0030','10:007:09:010:0059','10:007:09:140:0003','10:007:09:140:0010','10:007:09:230:0013']:
    ae=u['nameDisplayEvidence'];assert ae['kind']=='same_source_private_use_display_only' and ae['sourceLabel']==u['nameOfficial'];tvname=ae['displayLabel']
   assert x['area_name']==u['nameOfficial'] and v==tvv[d,town,tvname,n],(key,u['nameOfficial'])
  assert vv==[r[1] for r in u['votes']] and sum(vv)==st[2];statAgg[d]=[a+b for a,b in zip(statAgg[d],st)];townStat[d,town]=[a+b for a,b in zip(townStat[d,town],st)];villages.append([ballot,u['id'],vv,st])
 for d in (range(1,9) if ballot=='regional' else [9]):
  id=ids[d];c=ds[id];q=next(x for x in Q if int(x['area_code'])==d);st=[q[f] for f in rawfs]
  assert st==statAgg[d]==[c[f] for f in fs] and q['elected_num']==c['seats']
  contest.append([id,d,c['seats'],st])
  for n,x in enumerate(sorted((x for x in cs.values() if x['contest_id']==id),key=lambda x:int(x['ballot_number'])),1):
   a=next(r for r in A if int(r['area_code'])==d and int(r['cand_no'])==n);nr=nrmap[x['candidacy_id']];v=a['ticket_num'];pa=a['party_name'];party[pa]+=v
   assert [norm(a['cand_name']),pa,'男' if a['cand_sex']=='1' else '女',a['is_current']=='Y',mark(a['is_victor']),v,int(a['cand_birthyear'])]==[norm(x['candidate_name_official']),x['party_name_official'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes'],x['birth_year']]
   assert [norm(nr[0]),*nr[1:]]==[norm(x['candidate_name']),str(n),x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],v]
   w=wm.get(norm(a['cand_name']));assert bool(w)==x['elected_official'],(x,w)
   if w:assert [w[1],w[3],w[4],1911+int(w[2].split('.')[0])]==[x['gender'],nop(pa),v,x['birth_year']],(w,x)
   assert v==voteAgg[d,n]==sum(v for (di,t,b),v in tvg.items() if di==d and b==n)
   for town in [t for t,tr in towns.items() if tr in c['scope_names']]:
    ar=next(r for r in arch[id]['rows'] if r['candidacy_id']==x['candidacy_id'] and r['town']==towns[town]);assert ar['votes']==townVote[d,town,n]==tvg[d,town,n]
    townRows.append([id,towns[town],n,x['candidacy_id'],ar['votes']])
   candidate.append([x['candidacy_id'],id,n,x['candidate_name_official'],x['candidate_name'],x['party_name_official'],x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],v,x['birth_year'],x['elected_mark'],a['is_victor'],nr])
   if a['cand_name']!=x['candidate_name_official']:aliases.append([a['cand_name'],x['candidate_name_official']])
  pp=profiles[id]['town_profiles'];assert len(pp)==len(c['scope_names'])
  for town,tr in towns.items():
   if tr not in c['scope_names']:continue
   p=next(x for x in pp if x['town']==tr);sv=townStat[d,town];assert sv==[p[f] for f in fs];townStats.append([id,tr,sv])
np=next(l for l in pdf(K/'nccu.pdf',1,1).splitlines() if l.startswith('彰化縣'))
a=np.split();tot=nums(a[1]);vv=[nums(a[i]) for i in [2,4,6,8,10]]
assert tot==sum(party.values())==714429 and vv==[party[p] for p in ['中國國民黨','民主進步黨','台灣團結聯盟','台灣民族黨','無黨籍及未經政黨推薦']],(vv,party)
for packed in Path('.').glob('*.gz'):
 f=packed.name[:-3];fn=packed.name;sources[f]['packed']={'file':fn,'bytes':Path(fn).stat().st_size,'sha256':H(fn)}
for f in ['nccu.pdf','gazette.pdf']:sources[f]=J(K/'proof.json')['sources'][f]
proof={'schemaVersion':1,'year':2014,'office':'council','county':'彰化县','taskId':'51157c713002c30d16cdd586','pollingDate':'2014-11-29','sourceFamily':'CEC direct regional and plains A/L original all88 candidate fields 1178 ballot-village units, TV exact prior archived bytes, actual original NCCU national PDF from frozen main, historical previous raw roster exact audit not fresh, CEC original official gazette54 winners','sources':sources,'nccuArchivedAudit':N,'nccuOriginal':{'physicalPage':1,'line':np,'byParty':dict(party),'validVotes':tot},'announcement':{'number':'10331502381','date':'2014-12-05','physicalPages':[16,17,18],'winners':winners},'candidates':candidate,'contests':contest,'townRows':sorted(townRows),'townStats':sorted(townStats),'villages':villages,'aliases':sorted(set(map(tuple,aliases))),'extent':{'districts':9,'candidates':88,'winners':54,'townContestScopes':len(townStats),'townVotes':len(townRows),'townStatFields':len(townStats)*4,'rawVillageCells':8534,'villageBallotUnits':1178},'formalAssetBlob':'e6f1d273d46e6866decce523174726a0a6669430','limits':'Previous actual NCCU roster fixed audit, not fresh individual HTML. Distinct 2014 original NCCU PDF independent party total with CEC/TV exact. District 1-8 regional original full-town rows and district9 plains separate original 26 township rows; no split estimation, combined vote allocations or boundary claims.'}
# Subsequent office vacancy is not an election-day recount; verify both official original PDF texts and preserve the three original candidacy flags.
later1=norm(pdf('subsequent-2015-notice.pdf',1,1));later2=norm(pdf('subsequent-2016-meeting.pdf',2,3))
assert all(k in later1 for k in ['1043150374','施性鍾','楊竣程','7,908','當選無效'])
assert all(k in later2 for k in ['郭國賓','粘勝傑','4,868','9,804','不予遞補','不辦理補選'])
for f,u in [('subsequent-2015-notice.pdf','https://web.cec.gov.tw/api/file/caeb40f2-85df-4e76-8141-4b1ea05f0685.pdf'),('subsequent-2016-meeting.pdf','https://web.cec.gov.tw/api/file/5684cf04-4a76-41a8-b894-6811f3bea8d6.pdf')]:sources[f]={'url':u,'sha256':H(f),'bytes':Path(f).stat().st_size}
proof['villageDisplayAliases']=[[u['id'],u['nameOfficial'],u['nameDisplayEvidence']['displayLabel']] for b in ['regional','plains'] for u in J(b+'-village.json')['units'] if u.get('nameDisplayEvidence')]
assert len(proof['villageDisplayAliases'])==12
proof['subsequentOfficeEvents']={'electionDayNotRecount':True,'originalCertified':['施性鍾',12142,True,'郭國賓',14151,True,'楊竣程',7908,False,'粘勝傑',4868,False],'laterNotice':{'number':'1043150374','date':'2015-12-08','physicalPage':1,'disqualified':'施性鍾','replacement':'楊竣程','votes':7908},'laterMeeting':{'physicalPages':[2,3],'vacancyEffective':'2016-01-25','disqualified':'郭國賓','nextNonElected':'粘勝傑','votes':4868,'thresholdBasis':9804,'noReplacementOrByElection':True},'note':'Post-election invalidation of office and statutory succession, not recount or replacement of original certified election-day marks.'}
assert [[r[3],r[10],r[9]] for r in candidate if r[3] in ['施性鍾','郭國賓','楊竣程','粘勝傑']]==[['楊竣程',7908,False],['粘勝傑',4868,False],['施性鍾',12142,True],['郭國賓',14151,True]]
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(proof['extent'],contest,dict(party),proof['aliases'])
