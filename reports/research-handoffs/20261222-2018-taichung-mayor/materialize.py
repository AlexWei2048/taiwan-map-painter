"""Materialize a 2018 Taichung village result table without authorizing any geometry."""
import csv, hashlib,json,sys
from pathlib import Path
from urllib.parse import quote
root=Path(sys.argv[1]).resolve()
csvfile=Path(sys.argv[2])
D=Path(__file__).parent
def read(p):return json.loads(p.read_bytes())
E=read(D/'source-review.json')
S=read(root/'assets/history-local-2018.json')
C=next(x for x in S['contests'] if x['contest_id']=='2018-mayor:台中市:regional:台中市')
cand=sorted([c for c in S['candidacies'] if c['contest_id']==C['contest_id']],key=lambda c:int(c['ballot_number']))
assert [c['candidate_name_official'] for c in cand]==E['numericFields'][:3]
c=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in cand]
q={}
assert hashlib.sha256(csvfile.read_bytes()).hexdigest()=='1d6ab9931d73ed2176befd17f89f2df5cfc5224039418049fc8e9fdb30e37f3b'
for a in csv.DictReader(csvfile.open(encoding='utf-8-sig')):
 assert a['選舉名稱']=='2018年直轄市長選舉' and a['屆期']=='2018' and a['縣市']==a['選區']=='臺中市'
 n=int(a['號次']);k=(a['鄉鎮市區'],a['村里'],n);assert a['候選人']==c[n-1]['nameOfficial'] and k not in q
 q[k]=int(a['得票數'])
g={x['id']:x for x in read(root/'assets/village-history/2019-11-21/66000.json')}
u=[]; tvVariants=[]
for k,n,v in sorted(E['villages']):
 tid='66000'+k[3]; gid=tid+k[4]
 r=g[tid+k[4][-3:]]
 assert r['townId']==tid and (r['nameOfficial']==n or (n,r['nameOfficial'])==('龜壳里','龜売里'))
 # Use the election-era official notice town names, not coordinates or today’s geometry.
 townO={
  '010':'中區','020':'東區','030':'南區','040':'西區','050':'北區','060':'西屯區','070':'南屯區','080':'北屯區',
  '090':'豐原區','100':'東勢區','110':'大甲區','120':'清水區','130':'沙鹿區','140':'梧棲區','150':'后里區','160':'神岡區',
  '170':'潭子區','180':'大雅區','190':'新社區','200':'石岡區','210':'外埔區','220':'大安區','230':'烏日區','240':'大肚區',
  '250':'龍井區','260':'霧峰區','270':'太平區','280':'大里區','290':'和平區'}[k[3]]
 for idx,num in enumerate(v[:3],1):
  key=(townO,n,idx)
  if key not in q and n=='龜壳里':
   options=[x for x in q if x[0]==townO and x[2]==idx and x[1] in ('龜殼里','龜売里','龜売里')]
   assert len(options)==1
   key=options[0]; tvVariants.append((n,key[1]))
  assert q.pop(key)==num,(key,num)
 candidate=dict(id='2018-mayor:'+gid,county='台中市',countyOfficial='臺中市',countyCode='66000',town=r['town'],townOfficial=townO,townCode=tid,name=r['name'] if n!='龜壳里' else '龟壳里',nameOfficial=n,sourceCode=gid,originalReportingCode=''.join(k[:5]),districtCode='00',unitType='village',statistics=dict(zip(E['numericFields'][3:],v[3:])),votes=[[a['id'],n] for a,n in zip(c,v[:3])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_village_record')
 u.append(candidate)
assert not q and len(u)==len({r['sourceCode'] for r in u})==625 and len({r['townCode'] for r in u})==29
assert [sum(v) for v in zip(*(r[2] for r in E['villages']))]==[15919,619855,827996,2213789,1493365,1463770,29595]
archive='votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市市長/'
V='https://www.taiwanvotes.tw/data/csv/'+quote('縣市長_2018_臺中市.csv')+'?v=20261215012911'
P=[dict(url=E['download'],sha256=E['sha256'],access='record',delivery='official_structured_village_as_published',members=[dict(path=archive+n+'.csv',sha256=h) for n,h in E['members'].items()]),dict(url=E['notice'],sha256=E['noticeSha256'],access='record',delivery='official_station_village_roster_scope_only'),dict(url=E['stampedNotice'],sha256=E['stampedSha256'],access='record',delivery='official_stamped_official_glyph_scope_only'),dict(url=V,sha256=hashlib.sha256(csvfile.read_bytes()).hexdigest(),access='record',delivery='same_cec_archive_secondary_public_all_votes'),dict(url='https://vote.nccu.edu.tw/cec/vote32.asp?pass1=L%3A89%40I%3E%3E%3E%3E888%3B%3E%3E%3A%3F8888',access='record',delivery='39_taiping_candidate_3_vote_values_sample_only')]
R=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='66000',county='台中市',candidates=c,units=u,provenance=P,verification=dict(cec=dict(status='record',delivery='official_archive_village_totals_and_upper_tier_reconciled'),nccu=dict(status='partial_crosscheck',scope='Taiping, 39 village rows candidate 3 only'),taiwanvotes=dict(status='record',scope='same CEC archive, 1875 candidate values, no independent counting')),mapRenderable=False,boundaryVersion=None)
(root/'assets/village-elections/2018-mayor-regional/66000.json').write_text(json.dumps(R,ensure_ascii=False,separators=(',',':'))+'\n')
print('625 official villages, 1875/TaiwanVotes, scope-name variants',tvVariants)
