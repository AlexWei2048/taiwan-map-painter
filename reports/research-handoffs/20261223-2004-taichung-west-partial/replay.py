"""Replay original 2004 West District rows without assigning either duplicate name.
Usage: python replay.py /path/to/verified/downloads. Existing files only; source pins
contain public URLs and exact checksums. No production writes.
"""
import sys,json,csv,hashlib,collections
from pathlib import Path
D=Path(sys.argv[1]); proof=json.load(open(Path(__file__).with_name('proof.json')))
load=lambda f:json.load(open(D/f))
for pinned in proof['sourcePins']:
 f,url,digest,size,*_=pinned
 b=(D/f).read_bytes()
 assert len(b)==size and hashlib.sha256(b).hexdigest()==digest,f
P=load('10019-profiles-L.json')['10_019_00_040_0000']
T=collections.defaultdict(dict)
for r in load('10019-tickets-L.json')['10_019_00_040_0000']:T[r['li_code']][int(r['cand_no'])]=r['ticket_num']
L={u['originalReportingCode']:u for u in load('10019-Dec2004.json')['units']}
N=collections.defaultdict(dict);S={};TV=collections.defaultdict(list);town='臺中市西區'
for r in csv.DictReader(open(D/'nccu-votes.csv',encoding='utf-8-sig')):
 if r['鄉鎮區']==town:N[r['里'][len(town):]][int(r['號次'])]=int(r['里_得票數'])
for r in csv.DictReader(open(D/'nccu-stats.csv',encoding='utf-8-sig')):
 if r['鄉鎮']==town:S[r['里'][len(town):]]=list(map(int,[r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]))
for r in csv.DictReader(open(D/'10019-tv.csv',encoding='utf-8-sig')):
 if r['村里']:TV[r['村里']].append([r['鄉鎮市區'],r['號次'],int(r['得票數'])])
def rows(f):return list(csv.reader(open(D/f,encoding='utf-8-sig')))
A={r[4]:(r[3],r[5].strip())for r in rows('elbase-mirror.csv')if r[:2]==['03','019'] and r[4]!='0000'}
AP={r[4]:(r[3],[int(r[9]),int(r[8]),int(r[6]),int(r[7])])for r in rows('elprof-mirror.csv')if r[:2]==['03','019'] and r[4]!='0000' and r[5]=='0'}
AT=collections.defaultdict(dict)
for r in rows('elctks-mirror.csv'):
 if r[:2]==['03','019'] and r[4]!='0000' and r[5]=='0':AT[r[4]][int(r[6])]=int(r[7])
allrows={**proof['admitted'],**proof['held']}
assert set(allrows)=={r['li_code']for r in P}
sums=[0]*6
for r in P:
 c=r['li_code'];z=allrows[c];n=r['area_name'];v=T[c];st=[r[k]for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 assert z['name']==n==A[c][1]==L[c]['nameOfficial'] and L[c]['townOfficial']=='西區' and L[c]['id']==z['decRosterId']
 assert v==AT[c] and AP[c][1]==st==z['stats'] and [v[1],v[2]]==z['votes']
 assert A[c][0]==z['archiveCode'][1] and AP[c][0]==z['profileArchiveCode'][1]
 assert sum(v.values())==st[2] and st[1]==st[2]+st[3]
 if c in proof['admitted']:
  assert N[n]==v and S[n]==st and TV[n]==z['taiwanVotesOriginalRows']
  assert [w[2] for w in sorted([w for w in TV[n] if w[0]=='西區'],key=lambda w:w[1])]==z['votes']
 sums=[a+b for a,b in zip(sums,z['votes']+st)]
assert sums==proof['fullTown']==[31775,33079,81959,65942,64854,1088]
assert set(proof['held'])=={'0039','0050'}
assert [sum(z['votes'][i]for z in proof['held'].values())for i in range(2)]+[sum(z['stats'][i]for z in proof['held'].values())for i in range(4)]==[N['吉龍里'][1],N['吉龍里'][2]]+S['吉龍里']==proof['heldCombined']
print('23 admitted rows exact across all three sources; 2 original groups held; full town exact')
