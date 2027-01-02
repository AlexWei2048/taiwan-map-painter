import csv,json,collections as C,hashlib,re,subprocess
from pathlib import Path
from html.parser import HTMLParser
B=Path('.'); K=Path('../kinmen2018-council');J=lambda p:json.load(open(p));H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
S=J(K/'formal.json');T=J(K/'council-town.json');P=J(K/'council-profiles.json');V=J('village.json')
class Table(HTMLParser):
 def __init__(self):super().__init__();self.r=None;self.c=None;self.rows=[]
 def handle_starttag(self,t,a):
  if t=='tr':self.r=[]
  if t=='td' and self.r is not None:self.c=''
 def handle_data(self,d):
  if self.c is not None:self.c+=d
 def handle_endtag(self,t):
  if t=='td' and self.c is not None:self.r.append(self.c.strip());self.c=None
  if t=='tr' and self.r is not None:self.rows.append(self.r);self.r=None
def table(p):x=Table();x.feed(Path(p).read_text());return x.rows
def rows(p):return [[v.lstrip("'") for v in r] for r in csv.reader(open(p,encoding='utf-8-sig'))]
fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];towns={'南竿鄉':'南竿乡','北竿鄉':'北竿乡','莒光鄉':'莒光乡','東引鄉':'东引乡'}
ids=['2018-council:连江县:regional:第'+str(i)+'选举区' for i in [1,2,3,4]]
cs={x['candidacy_id']:x for x in S['candidacies'] if x['contest_id'] in ids};ds={x['contest_id']:x for x in S['contests'] if x['contest_id'] in ids}
assert len(cs)==13 and len(ds)==4
rawFiles={'elbase.csv':B/'elbase.csv','elcand.csv':K/'elcand.csv','elctks.csv':B/'elctks.csv','elprof.csv':B/'elprof.csv'}
sha={Path(x['path']).name:x['sha256'] for x in V['provenance'][0]['members']}
assert all(H(f)==sha[n] for n,f in rawFiles.items())
parties=dict(rows(K/'elpaty.csv'));official=[r for r in rows(rawFiles['elcand.csv']) if r[:2]==['09','007']]
assert len(official)==13
register=[]
for l in subprocess.check_output(['pdftotext','-f','20','-l','21','-layout',str(K/'register.pdf'),'-'],text=True).splitlines():
 m=re.match(r'\s*連江縣第([1-4])選舉區\s+(\S+)\s+(\S+)\s+(\S+)',l)
 if m:register.append([int(m[1]),m[2],m[3],m[4]])
assert len(register)==13
N=table('nccu-roster.html');Q=table('nccu-districts.html');assert len(N)==13 and len(Q)==4
assert H('tv.csv')==next(x['sha256'] for x in V['provenance'] if 'taiwanvotes' in x['url'])
NMap={(int('一二三四'.index(r[0][4])+1),int(r[2])):r for r in N}
# Actual signed originals visually inspected, not OCR; names and winners full official.
signed_names=[['林貽祥','曹爾章','曹丞君','林惠萍','陳書建','曹以標','林明揚'],['陳玉發','王長明','周瑞國'],['陳貽斌','王孝榛'],['張永江']]
winners=[[1,'陳書建','男','中國國民黨',749,31],[1,'曹爾章','男','中國國民黨',739,31],[1,'林惠萍','女','中國國民黨',675,31],[1,'林明揚','男','中國國民黨',616,31],[1,'曹以標','男','無',572,31],[2,'陳玉發','男','中國國民黨',554,31],[2,'周瑞國','男','中國國民黨',506,31],[3,'王孝榛','男','無',559,31],[4,'張永江','男','中國國民黨',605,31]]
wm={(r[0],r[1]):r for r in winners};nop=lambda s:'無' if s=='無黨籍及未經政黨推薦' else s
tv=list(csv.DictReader(open('tv.csv',encoding='utf-8-sig')));tvg=C.Counter();tvv={}
for r in tv:
 d=int(re.search(r'第0*(\d+)選區',r['選區'])[1]);n=int(r['號次']);k=(d,r['鄉鎮市區'],r['村里'],n);assert k not in tvv;tvv[k]=int(r['得票數']);tvg[d,r['鄉鎮市區'],n]+=int(r['得票數'])
 c=cs[ids[d-1]+':'+str(n)];assert (r['候選人'],r['政黨'],r['當選註記'] in ['*','!'])==(c['candidate_name_official'],c['party_name_official'],c['elected_official'])
raw={n:[r for r in rows(f) if r[:2]==['09','007']] for n,f in rawFiles.items()}
base={tuple(r[:5]):r[5] for r in raw['elbase.csv']};votes={tuple(r[:6])+ (int(r[6]),):int(r[7]) for r in raw['elctks.csv']};prof={tuple(r[:6]):[int(r[i]) for i in [9,8,6,7]] for r in raw['elprof.csv']}
assert len(votes)==104 and len(prof)==27
arch={x['contest_id']:x for x in T['contests'] if x['contest_id'] in ids};profiles={x['contest_id']:x for x in P['contests'] if x['contest_id'] in ids}
station=[];candidate=[];contest=[];townRows=[];townStats=[]
for u in V['units']:
 k=tuple(u['id'].split(':'));pps=[a for a in prof if a[:5]==k and a[5]!='0'];assert len(pps)==1;key=pps[0];d=int(k[2]);ns=[n for n in range(1,len(signed_names[d-1])+1)];vv=[votes[key+(n,)] for n in ns];st=prof[key]
 assert base[k]==u['nameOfficial'] and vv==[v[1] for v in u['votes']] and st==[u['statistics'][f] for f in fs] and sum(vv)==st[2]
 assert vv==[tvv[d,u['townOfficial'],u['nameOfficial'],n] for n in ns]
 assert [votes[k+('0',n)] for n in ns]==vv and prof[k+('0',)]==st
 station.append([d,key[5],u['townOfficial'],u['nameOfficial'],vv,st,u['id'],u['unitType']])
assert len(station)==9 and sum(len(x[4]) for x in station)==len(tv)==39
D=[r for rr in J('tickets.json').values() for r in rr];E=[r for rr in J('profiles.json').values() for r in rr]
assert len(D)==39 and len(E)==9
for x in D:
 k=(x['prv_code'],x['city_code'],x['area_code'],x['dept_code'],x['li_code'],'0',x['cand_no']);c=cs[ids[int(k[2])-1]+':'+str(k[6])]
 assert votes[k]==x['ticket_num'] and base[k[:5]]==x['area_name'] and [x['cand_name'],x['party_name'],x['cand_sex']=='1',x['is_current']=='Y',str(x['is_victor']).strip() in ['*','!'],int(x['cand_birthyear'])]==[c['candidate_name_official'],c['party_name_official'],c['gender']=='男',c['incumbent_at_election'],c['elected_official'],c['birth_year']]
for x in E:
 k=(x['prv_code'],x['city_code'],x['area_code'],x['dept_code'],x['li_code'],'0')
 assert prof[k]==[x['votable_population'],x['vote_ticket'],x['valid_ticket'],x['invalid_ticket']] and base[k[:5]]==x['area_name']

for d,id in enumerate(ids,1):
 c=ds[id];town=next(t for t,x in towns.items() if x==c['scope_names'][0]);tcode=f'{d*10:03d}';dk=('09','007',f'{d:02d}','000','0000','0');tk=('09','007',f'{d:02d}',tcode,'0000','0')
 st=prof[dk];assert st==prof[tk]==[c[f] for f in fs];q=Q[d-1];assert [int(q[i]) for i in [2,9,10,11]]==st and int(q[6])==c['seats']
 contest.append([id,d,c['seats'],st])
 for n,x in enumerate(sorted((x for x in cs.values() if x['contest_id']==id),key=lambda x:int(x['ballot_number'])),1):
  ce=next(r for r in official if int(r[2])==d and int(r[5])==n);nr=NMap[d,n];val=votes[dk+(n,)];mark=ce[14].strip();pa=parties[ce[7]] if ce[7]!='999' else '無黨籍及未經政黨推薦'
  assert [ce[6],pa,'男' if ce[8]=='1' else '女',ce[13]=='Y',mark in ['*','!'],val]==[x['candidate_name_official'],x['party_name_official'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes']]
  assert [nr[1],nr[5],'男' if nr[3]=='M' else '女',nr[9]=='Y',nr[8]=='Y',int(nr[6])]==[ce[6],pa,x['gender'],x['incumbent_at_election'],x['elected_official'],val]
  assert signed_names[d-1][n-1]==ce[6] and x['birth_year']==int(nr[4])==1911+int(ce[9][:3])
  assert any(r[0]==d and r[2:]==[ce[6],nop(pa)] for r in register)
  win=wm.get((d,ce[6]));assert bool(win)==x['elected_official']
  if win:assert win[2:5]==[x['gender'],nop(pa),val]
  assert votes[tk+(n,)]==val==tvg[d,town,n]==sum(r[4][n-1] for r in station if r[0]==d)
  ar=next(r for r in arch[id]['rows'] if r['candidacy_id']==x['candidacy_id']);assert ar['votes']==val and ar['town']==towns[town]
  townRows.append([id,towns[town],n,x['candidacy_id'],val])
  candidate.append([x['candidacy_id'],id,n,x['candidate_name_official'],x['candidate_name'],x['party_name_official'],x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes'],x['birth_year'],x['elected_mark'],mark,nr])
 pp=profiles[id]['town_profiles'];assert len(pp)==1 and pp[0]['town']==towns[town] and st==[pp[0][f] for f in fs] and st==[sum(r[5][i] for r in station if r[0]==d) for i in range(4)]
 townStats.append([id,towns[town],st])
assert [sum(x[3][i] for x in contest) for i in range(4)]==prof[('09','007','00','000','0000','0')]==[10771,7684,7489,195]
urls=J('urls.json');urls.update({'finalnames.pdf':'https://web.cec.gov.tw/api/file/86878023-ef78-4504-8517-052541e9f117.pdf','bulletin.pdf':'https://web.cec.gov.tw/api/file/d0ad7687-e8d7-4ba7-a02c-3927a1cd63b3.pdf'})
prior=J(K/'proof.json')['sources'];sources={f:{'url':urls[f],'sha256':H(f),'bytes':Path(f).stat().st_size} for f in ['nccu-roster.html','nccu-districts.html','tv.csv','finalnames.pdf','bulletin.pdf','elbase.csv','elprof.csv','elctks.csv']}
for f in ['notice.pdf','register.pdf','elcand.csv','elpaty.csv']:sources[f]=prior[f]
for f in ['tickets.json','profiles.json']:
 if Path(f).exists():
  p=next(x for x in V['provenance'] if '/'+f.split('.')[0]+'/' in x['url']);assert H(f)==p['sha256'];sources[f]={'url':p['url'],'sha256':H(f),'bytes':Path(f).stat().st_size}
proof={'schemaVersion':1,'year':2018,'office':'council','county':'连江县','taskId':'a9caee0621cb33e83003b735','pollingDate':'2018-11-24','sourceFamily':'CEC official national ZIP four exact member hashes independently recovered from frozen public mirror; signed roster and signed nine winner original PDF, NCCU original 13 candidate and 4 district HTML, TV exact archived same-source bytes','sources':sources,'officialArchive':V['provenance'][0],'announcement':{'number':'1073150509','date':'2018-11-30','physicalPages':[31],'winners':winners},'signedRoster':{'number':'1073150140','date':'2018-11-13','physicalPages':[1],'namesByDistrictAndBallot':signed_names},'registration':register,'nccuDistrictRows':Q,'candidates':candidate,'contests':contest,'townRows':sorted(townRows),'townStats':sorted(townStats),'stations':station,'rawCountyOriginals':raw,'extent':{'districts':4,'candidates':13,'winners':9,'towns':4,'townVotes':13,'townStatFields':16,'stations':9,'rawVillageCells':39,'villageUnits':9,'combinedUnits':8},'formalAssetBlob':'5fb5c2c95b5a0d18f226a75b072e21582c8087aa','villageAssetBlob':'a54d1c779befea83afd55f3370bf98618d62ef1c','limits':'No later office-holding inference. Eight combined official reporting groups stay whole; no split, no map or election-day legal geometry claim. No discrepancy on actual candidate votes, identity, incumbency, gender, formal winner or four core statistics.'}
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(proof['extent'],contest)
