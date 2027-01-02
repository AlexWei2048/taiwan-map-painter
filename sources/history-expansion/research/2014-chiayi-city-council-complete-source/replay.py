import csv,json,collections as C,hashlib,re,subprocess,unicodedata
from pathlib import Path
J=lambda p:json.load(open(p));H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest();nums=lambda s:int(s.replace(',',''));norm=lambda s:unicodedata.normalize('NFKC',s)
S=J('formal.json');T=J('council-town.json');P=J('council-profiles.json');V=J('village.json');N=J('nccu-archive-extract.json')
def flatten(p):return [x for rr in J(p).values() for x in rr]
def pdf(p,f,l):return subprocess.check_output(['pdftotext','-f',str(f),'-l',str(l),'-layout',str(p),'-'],text=True)
fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];rawfs=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];towns={'東區':'东区','西區':'西区'}
ids=['2014-council:嘉义市:regional:第'+str(i)+'选举区' for i in [1,2]]
cs={x['candidacy_id']:x for x in S['candidacies'] if x['contest_id'] in ids};ds={x['contest_id']:x for x in S['contests'] if x['contest_id'] in ids};assert len(cs)==34 and len(ds)==2
A=flatten('A-tickets.json');Q=flatten('A-profiles.json');D=flatten('L-tickets.json');E=flatten('L-profiles.json')
assert len(A)==34 and len(Q)==2 and len(D)==1434 and len(E)==84
for f in ['L-tickets.json','L-profiles.json','tv.csv']:
 k='tickets/' if f=='L-tickets.json' else 'profiles/' if f=='L-profiles.json' else 'taiwanvotes'
 assert H(f)==next(x['sha256'] for x in V['provenance'] if k in x['url'])
assert H('nccu.pdf')=='58308af946453632b98516a48c50df9951fccbeecac142f1df987c5c56b234a6' and H('gazette.pdf')=='b8e6a3ad194dd506e50596fa2dc6ffd6b6a078294a14356ee75f212d157575d0'
# Actual original gazette PDF physical 30 contains 24 winners before Kinmen heading.
pg=pdf('gazette.pdf',30,30);pg=pg[pg.index('(十四) 嘉義市'):pg.index('(十五)')]
winners=[]
for l in pg.splitlines():
 m=re.search(r'(第\s*([12])\s*選舉區\s+)?(\S+)\s+([男女女])\s+([\d.]+)\s+(\S+)\s+([\d,]+)\s*$',l)
 if m:
  name=norm(m[3]);sex=norm(m[4]);birth=m[5];party=norm(m[6]);v=nums(m[7]);winners.append([name,sex,birth,party,v])
assert len(winners)==24
wm={r[0]:r for r in winners};assert len(wm)==24
mark=lambda x:str(x).strip() in ['*','!'];nop=lambda p:'無' if p=='無黨籍及未經政黨推薦' else p
nrmap={x['id']:x['expected'] for x in N['result']['records']};assert len(nrmap)==34 and N['result']['recordsMatch'] and not N['result']['mismatches']
tv=list(csv.DictReader(open('tv.csv',encoding='utf-8-sig')));assert len(tv)==1434
tvg=C.Counter();tvv={};aliases=[]
for r in tv:
 d=int(re.search(r'第0*(\d+)選區',r['選區'])[1]);n=int(r['號次']);k=(d,r['鄉鎮市區'],r['村里'],n);assert k not in tvv;tvv[k]=int(r['得票數']);tvg[d,r['鄉鎮市區'],n]+=int(r['得票數']);c=cs[ids[d-1]+':'+str(n)]
 assert [norm(r['候選人']),r['政黨'],mark(r['當選註記'])]==[norm(c['candidate_name_official']),c['party_name_official'],c['elected_official']]
 if r['候選人']!=c['candidate_name_official']:aliases.append([r['候選人'],c['candidate_name_official']])
pkeys=lambda r:(r['prv_code'],r['city_code'],r['area_code'],r['dept_code'],r['li_code'])
vm={tuple(u['id'].split(':')):u for u in V['units']};assert len(vm)==84
vd={pkeys(x)+(int(x['cand_no']),):x for x in D};ve={pkeys(x):x for x in E};assert len(vd)==1434 and len(ve)==84
vill=[];voteAgg=C.Counter();statAgg=C.defaultdict(lambda:[0]*4)
for key,u in vm.items():
 d=int(key[2]);cnum=sum(x['contest_id']==ids[d-1] for x in cs.values());st=[ve[key][f] for f in rawfs]
 assert st==[u['statistics'][f] for f in fs] and [ve[key]['area_name']]==[u['nameOfficial']]
 vv=[]
 for n in range(1,cnum+1):
  x=vd[key+(n,)];c=cs[ids[d-1]+':'+str(n)];v=x['ticket_num'];vv.append(v);voteAgg[d,n]+=v
  assert [norm(x['cand_name']),x['party_name'],x['cand_sex']=='1',x['is_current']=='Y',mark(x['is_victor']),int(x['cand_birthyear'])]==[norm(c['candidate_name_official']),c['party_name_official'],c['gender']=='男',c['incumbent_at_election'],c['elected_official'],c['birth_year']]
  tvname=u['nameOfficial']
  if u['id']=='10:020:02:020:0018':
   assert u['nameDisplayEvidence']['sourceLabel']==u['nameOfficial']=='磚\ue008里' and u['nameDisplayEvidence']['displayLabel']=='磚磘里';tvname='磚磘里'
  assert x['area_name']==u['nameOfficial'] and v==tvv[d,u['townOfficial'],tvname,n]
 assert vv==[r[1] for r in u['votes']] and sum(vv)==st[2];statAgg[d]=[a+b for a,b in zip(statAgg[d],st)];vill.append([u['id'],vv,st])
arch={x['contest_id']:x for x in T['contests'] if x['contest_id'] in ids};profiles={x['contest_id']:x for x in P['contests'] if x['contest_id'] in ids}
candidate=[];contest=[];townRows=[];townStats=[];party=C.Counter()
for d,id in enumerate(ids,1):
 c=ds[id];town=next(t for t,x in towns.items() if x==c['scope_names'][0]);q=next(x for x in Q if int(x['area_code'])==d);st=[q[f] for f in rawfs]
 assert st==statAgg[d]==[c[f] for f in fs] and q['elected_num']==c['seats']
 contest.append([id,d,c['seats'],st])
 for n,x in enumerate(sorted((x for x in cs.values() if x['contest_id']==id),key=lambda x:int(x['ballot_number'])),1):
  a=next(r for r in A if int(r['area_code'])==d and int(r['cand_no'])==n);nr=nrmap[x['candidacy_id']];v=a['ticket_num'];pa=a['party_name'];party[pa]+=v
  assert [norm(a['cand_name']),pa,'男' if a['cand_sex']=='1' else '女',a['is_current']=='Y',mark(a['is_victor']),v,int(a['cand_birthyear'])]==[norm(x['candidate_name_official']),x['party_name_official'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes'],x['birth_year']]
  assert [norm(nr[0]),*nr[1:]]==[norm(x['candidate_name']),str(n),x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],v]
  w=wm.get(norm(a['cand_name']));assert bool(w)==x['elected_official']
  if w:assert [w[1],w[3],w[4],1911+int(w[2].split('.')[0])]==[x['gender'],nop(pa),v,x['birth_year']],(w,x)
  assert v==voteAgg[d,n]==tvg[d,town,n];ar=next(r for r in arch[id]['rows'] if r['candidacy_id']==x['candidacy_id']);assert ar['votes']==v and ar['town']==towns[town]
  townRows.append([id,towns[town],n,x['candidacy_id'],v]);candidate.append([x['candidacy_id'],id,n,x['candidate_name_official'],x['candidate_name'],x['party_name_official'],x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],v,x['birth_year'],x['elected_mark'],a['is_victor'],nr])
  if a['cand_name']!=x['candidate_name_official']:aliases.append([a['cand_name'],x['candidate_name_official']])
 pp=profiles[id]['town_profiles'];assert len(pp)==1 and pp[0]['town']==towns[town] and st==[pp[0][f] for f in fs]
 townStats.append([id,towns[town],st])
np=next(l for l in pdf('nccu.pdf',1,1).splitlines() if l.startswith('嘉義市'))
# Original PDF order: total, KMT, DPP, Taiwan Solidarity Union, other party (only Tree Party), independent.
a=np.split();tot=nums(a[1]);vv=[nums(a[i]) for i in [2,4,6,8,10]]
assert tot==sum(party.values())==144568 and vv==[party[p] for p in ['中國國民黨','民主進步黨','台灣團結聯盟','樹黨','無黨籍及未經政黨推薦']]
urls=J('urls.json');sources={f:{'url':urls[f],'sha256':H(f),'bytes':Path(f).stat().st_size} for f in ['A-tickets.json','A-profiles.json','L-tickets.json','L-profiles.json','tv.csv','nccu.pdf','gazette.pdf']}
sources['nccu.pdf']['originalURL']='https://vote.nccu.edu.tw/cec/G2014005.PDF';sources['nccu.pdf']['gitBlob']='76d6026901914b97f46cb5d1a85e1ec6d560ed83';sources['gazette.pdf']['originalURL']='https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg020235/ch02/type3/gov15/num3/Eg.pdf';sources['gazette.pdf']['gitBlob']='de1ad89466c18200adaf4421a021f696d2932a0a'
proof={'schemaVersion':1,'year':2014,'office':'council','county':'嘉义市','taskId':'ababa6eaf71bc2078af2ac27','pollingDate':'2014-11-29','sourceFamily':'Actual CEC direct A/L original all 34 candidate fields and 84 villages, TV same exact archived replay, actual original NCCU national PDF from frozen main verified SHA and historical raw roster exact audit (fresh HTML503), CEC original official gazette all24 winners','sources':sources,'nccuArchivedAudit':N,'nccuOriginal':{'physicalPage':1,'line':np,'byParty':dict(party),'validVotes':tot},'announcement':{'number':'10331502381','date':'2014-12-05','physicalPage':30,'winners':winners},'candidates':candidate,'contests':contest,'townRows':sorted(townRows),'townStats':sorted(townStats),'villages':vill,'aliases':sorted(set(map(tuple,aliases))),'villageDisplayAlias':{'id':'10:020:02:020:0018','original':'磚\ue008里','displayAndTV':'磚磘里','existingFormalEvidence':'nameDisplayEvidence same_source_private_use_display_only; no code or map change'},'extent':{'districts':2,'candidates':34,'winners':24,'towns':2,'townVotes':34,'townStatFields':8,'rawVillageCells':1434,'villageUnits':84},'formalAssetBlob':'e6f1d273d46e6866decce523174726a0a6669430','limits':'Fresh individual NCCU HTML HTTP503 once; no fresh individual claim. Actual original NCCU PDF independent party total crosscheck with fixed complete old individual audit. No source conflation, new raw values, boundaries or later office holding claim.'}
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(proof['extent'],contest,dict(party),proof['aliases'])
