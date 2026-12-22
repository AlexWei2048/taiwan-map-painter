from pathlib import Path
import json,collections,hashlib,sys,csv,subprocess
p=Path(__file__).parent
paper='https://client.matsu.idv.tw/literature/matsunews/2002_01.pdf'
assert hashlib.sha256((p/'2002_01.pdf').read_bytes()).hexdigest()=='a82a70e57101cefe2bbdf8b8293c273d0c1f873166b322a2630d82399270f7d7'
# 2002-01-26 p1 PDF page50 official commission allocation; 2002-01-27 p1 PDF page52 two separate official tables.
groups=[(1,'南竿鄉','介壽村'),(1,'南竿鄉','復興村、福澳村'),(1,'南竿鄉','清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村'),(2,'北竿鄉','塘岐村、后澳村、橋仔村'),(2,'北竿鄉','坂里村、白沙村、芹壁村'),(3,'莒光鄉','青帆村、田澳村、西坵村'),(3,'莒光鄉','大坪村、福正村'),(4,'東引鄉','中柳村、樂華村')]
council_votes=[[70,23,6,71,99,101,53,226,48,248,67],[83,20,3,162,44,242,36,25,125,80,43],[38,182,18,41,26,143,143,71,33,131,51],[144,184],[76,72],[140,106],[34,131],[281,35,143]]
council_stats=[[1419,1028,1012,16],[1148,877,863,14],[1356,896,877,19],[935,361,328,33],[491,163,148,15],[393,247,246,1],[254,168,165,3],[592,467,459,8]]
chief_votes=[[386,189,417],[253,223,372],[214,276,376],[313],[137],[91,155],[49,110],[123,335]]
chief_stats=[[1410,1020,992,28],[1145,874,848,26],[1356,896,866,30],[925,356,313,43],[478,159,137,22],[392,247,246,1],[253,168,159,9],[592,467,458,9]]
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
raw_fields=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
def read(f):return json.loads((p/f).read_text())
def replay(office,votes,stats):
 prefix='chief-' if office=='township' else ''
 t=read(prefix+'tickets-T.json');d=read(prefix+'tickets-D.json');dp=read(prefix+'profiles-D.json')
 flat=[x for a in t.values() for x in a]
 dt=[x for a in d.values() for x in a]
 ds=[x for a in dp.values() for x in a]
 ret=[];roll=collections.defaultdict(lambda:([0]*4,collections.Counter()))
 for i,((j,town,n),v,s) in enumerate(zip(groups,votes,stats),1):
  a=[r for r in flat if int(r['tbox_no'])==i];z={r['cand_no']:r['ticket_num'] for r in a}
  assert z==dict(enumerate(v,1)),(office,i,z,v)
  assert sum(v)==s[2] and s[2]+s[3]==s[1] and s[1]<=s[0]
  rr,rv=roll[j]
  for k,x in enumerate(s):rr[k]+=x
  rv.update(z)
  ret.append(dict(station=i,county='連江縣',town=town,contest=j,nameOriginal=n,unitType='combined' if '、' in n else 'village',votes=z,statistics=dict(zip(fields,s))))
 for j,(r,v) in roll.items():
  a=[x for x in dt if int(x['dept_code'])==j];assert dict(v)=={x['cand_no']:x['ticket_num'] for x in a}
  b=[x for x in ds if int(x['dept_code'])==j];assert len(b)==1
  x=b[0];seen=[x[k] for k in raw_fields]
  # Council D columns malformed; paper and existing formal contest records fix this exact scope only.
  rotated=[x['invalid_ticket'],x['valid_ticket'],x['votable_population'],x['vote_ticket']]
  if office=='council':assert rotated==r,(j,rotated,r)
  else:assert seen==r,(j,seen,r)
 formal=json.loads(subprocess.check_output(['git','-C',sys.argv[1],'show',sys.argv[2]+':assets/history-local-2002.json']))
 for j,(r,v) in roll.items():
  towns=['','南竿乡','北竿乡','莒光乡','东引乡'];cid=f'2002-{office}:连江县:regional:'+('第'+str(j)+'选举区' if office=='council' else towns[j])
  cr=next(x for x in formal['contests'] if x['contest_id']==cid)
  assert [cr[k] for k in fields]==r
  candidates={int(x['ballot_number']):x['votes'] for x in formal['candidacies'] if x['contest_id']==cid}
  assert candidates==dict(v)
 print(office,len(ret),sum(len(r['votes']) for r in ret),len(ret)*4,'formal contests 4/4 exact')
 return ret
a=replay('council',council_votes,council_stats)
b=replay('township',chief_votes,chief_stats)
(p/'paper-replayed-groups.json').write_text(json.dumps({'council':a,'township':b},ensure_ascii=False,indent=2)+'\n')
