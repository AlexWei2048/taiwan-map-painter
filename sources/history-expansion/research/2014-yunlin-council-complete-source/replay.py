import csv,json,collections as C,hashlib,re,subprocess,unicodedata
from pathlib import Path
# Replay accepts the complete lossless packed original; only local reconstruction.
if not Path('regional-L-tickets.json').exists():
 import gzip
 Path('regional-L-tickets.json').write_bytes(gzip.decompress(Path('regional-L-tickets.json.gz').read_bytes()))
K=Path('../chiayi2014-council');J=lambda p:json.load(open(p));H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest();nums=lambda s:int(s.replace(',',''));norm=lambda s:unicodedata.normalize('NFKC',s)
S=J(K/'formal.json');T=J(K/'council-town.json');P=J(K/'council-profiles.json');N=J('nccu-archive-extract.json')
def flatten(p):return [x for rr in J(p).values() for x in rr]
def pdf(p,f,l):return subprocess.check_output(['pdftotext','-f',str(f),'-l',str(l),'-layout',str(p),'-'],text=True)
fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];rawfs=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];towns={u['townOfficial']:u['town'] for u in J('regional-village.json')['units']}
ids={d:('2014-council:云林县:'+'regional'+':第'+str(d)+'选举区') for d in range(1,7)}
cs={x['candidacy_id']:x for x in S['candidacies'] if x['contest_id'] in ids.values()};ds={x['contest_id']:x for x in S['contests'] if x['contest_id'] in ids.values()};assert len(cs)==71 and len(ds)==6
assert H(K/'nccu.pdf')=='58308af946453632b98516a48c50df9951fccbeecac142f1df987c5c56b234a6' and H(K/'gazette.pdf')=='b8e6a3ad194dd506e50596fa2dc6ffd6b6a078294a14356ee75f212d157575d0'
pg=norm(pdf(K/'gazette.pdf',19,21));pg=pg[pg.index('(五) 雲林縣'):pg.index('(六) 嘉義縣')]
winners=[]
for l in pg.splitlines():
 m=re.search(r'(第\s*(\d+)\s*選舉區\s+)?(\S+)\s+([男女女])\s+([\d.]+)\s+(\S+)\s+([\d,]+)\s*$',l)
 if m:winners.append([norm(m[3]),norm(m[4]),m[5],norm(m[6]),nums(m[7])])
assert len(winners)==43
wm={r[0]:r for r in winners};assert len(wm)==43
mark=lambda x:str(x).strip() in ['*','!'];nop=lambda p:'無' if p=='無黨籍及未經政黨推薦' else p
nrmap={x['id']:x['expected'] for x in N['result']['records']};assert len(nrmap)==71 and N['result']['recordsMatch'] and not N['result']['mismatches']
arch={x['contest_id']:x for x in T['contests'] if x['contest_id'] in ids.values()};profiles={x['contest_id']:x for x in P['contests'] if x['contest_id'] in ids.values()}
candidate=[];contest=[];townRows=[];townStats=[];party=C.Counter();aliases=[];villages=[];sources={};urls=J('urls.json')
for ballot,expected in [('regional',[71,6,4632,388])]:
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
 vm={tuple(u['id'].split(':')):u for u in V['units']};assert len(vm)==388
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
   if u['id'] in ['10:009:03:170:0018','10:009:05:130:0003','10:009:06:200:0021']:
    a0=u['nameDisplayEvidence'];assert a0['kind']=='same_source_private_use_display_only' and a0['sourceLabel']==u['nameOfficial'];tvname=a0['displayLabel']
   assert x['area_name']==u['nameOfficial'] and v==tvv[d,town,tvname,n],(key,u['nameOfficial'])
  assert vv==[r[1] for r in u['votes']] and sum(vv)==st[2];statAgg[d]=[a+b for a,b in zip(statAgg[d],st)];townStat[d,town]=[a+b for a,b in zip(townStat[d,town],st)];villages.append([ballot,u['id'],vv,st])
 for d in (range(1,7)):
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
np=next(l for l in pdf(K/'nccu.pdf',1,1).splitlines() if l.startswith('雲林縣'))
a=np.split();tot=nums(a[1]);vv=[nums(a[i]) for i in [2,4,6,8]]
assert tot==sum(party.values())==407455 and vv==[party[p] for p in ['中國國民黨','民主進步黨','台灣團結聯盟','無黨籍及未經政黨推薦']],(vv,party)
for f in ['nccu.pdf','gazette.pdf']:sources[f]=J(K/'proof.json')['sources'][f]
proof={'schemaVersion':1,'year':2014,'office':'council','county':'云林县','taskId':'1d907169069beed293ca8854','pollingDate':'2014-11-29','sourceFamily':'CEC direct regional A/L original all71 candidate fields 388 village units, TV exact prior archived bytes, actual original NCCU national PDF from frozen main, historical previous raw roster exact audit not fresh, CEC original official gazette43 winners','sources':sources,'nccuArchivedAudit':N,'nccuOriginal':{'physicalPage':1,'line':np,'byParty':dict(party),'validVotes':tot},'announcement':{'number':'10331502381','date':'2014-12-05','physicalPages':[19,20,21],'winners':winners},'candidates':candidate,'contests':contest,'townRows':sorted(townRows),'townStats':sorted(townStats),'villages':villages,'aliases':sorted(set(map(tuple,aliases))),'villageDisplayAliases':[{ 'id':u['id'],'original':u['nameOfficial'],'displayAndTV':u['nameDisplayEvidence']['displayLabel']} for u in V['units'] if u['id'] in ['10:009:03:170:0018','10:009:05:130:0003','10:009:06:200:0021']],'extent':{'districts':6,'candidates':71,'winners':43,'townContestScopes':20,'townVotes':241,'townStatFields':80,'rawVillageCells':4632,'villageBallotUnits':388},'formalAssetBlob':'e6f1d273d46e6866decce523174726a0a6669430','limits':'Previous actual NCCU roster fixed audit, not fresh individual HTML. Distinct 2014 original NCCU PDF independent party total with CEC/TV exact. All six original districts and twenty distinct original town rows; no split estimation, combined vote allocations or boundary claims.'}
proof['packedSources']={'regional-L-tickets.json':{'file':'regional-L-tickets.json.gz','sha256':H('regional-L-tickets.json.gz'),'bytes':Path('regional-L-tickets.json.gz').stat().st_size,'encoding':'gzip, deterministic mtime0; decoded bytes must equal original SHA and count'}}
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(proof['extent'],contest,dict(party),proof['aliases'])
