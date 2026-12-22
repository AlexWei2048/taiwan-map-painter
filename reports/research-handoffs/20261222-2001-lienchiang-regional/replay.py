import json,hashlib,collections,pathlib,subprocess,sys
p=pathlib.Path(__file__).parent
def read(n,sha=None):
 b=(p/n).read_bytes()
 if sha: assert hashlib.sha256(b).hexdigest()==sha
 return json.loads(b)
t=read('tickets-T.json','b68c2c6f7123c8da3e421781a75465b6814290e3617a9d417eb9b51a192b0284')
s=read('profiles-T.json','f6c6e282b6a8dbcefa871ecf22c2a27777ba446910ab37b73c58ab0090af96e6')
d=read('2001-04002-tickets-D.json','354b12d359a22e3e714ee9449d4b90f408b371bf88f4043708d77b0f94f01a56')
dp=read('2001-04002-profiles-D.json','0a054e1557e12c12979a034b61a286e58385e0989b513beea9310350cc7e4087')
# 2001-12-01 馬祖日報第1版，縣選委會提醒（明列每個投開票所配置前往投票村）
scope={1:(1,'介壽村','介寿村'),2:(1,'復興村','复兴村'),3:(1,'福澳村','福澳村'),4:(1,'清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村','清水村、仁爱村、津沙村、马祖村、珠螺村、四维村'),5:(2,'塘岐村、后澳村、橋仔村','塘岐村、后澳村、桥仔村'),6:(2,'坂里村、白沙村、芹壁村','坂里村、白沙村、芹壁村'),7:(3,'青帆村、田澳村、西坵村','青帆村、田澳村、西丘村'),8:(3,'大坪村、福正村','大坪村、福正村'),9:(4,'中柳村、樂華村','中柳村、乐华村')}
# name spelling as printed; later RIS name normalization requires evidence.
towns={1:('南竿鄉','南竿乡','09007010'),2:('北竿鄉','北竿乡','09007020'),3:('莒光鄉','莒光乡','09007030'),4:('東引鄉','东引乡','09007040')}
fields=dict(registered_voters='votable_population',ballots_cast='vote_ticket',valid_votes='valid_ticket',invalid_votes='invalid_ticket')
ret=[];roll=collections.defaultdict(collections.Counter)
for key,rs in t.items():
 i=int(rs[0]['tbox_no']);j,official,name=scope[i];q=s[key][0]
 votes={str(r['cand_no']):r['ticket_num'] for r in rs}; stats={f:q[k] for f,k in fields.items()}
 assert sum(votes.values())==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']
 roll[j].update(votes);roll[j].update(stats)
 ret.append(dict(station=i,originalDatabaseDept=rs[0]['dept_code'],town=towns[j][1],townOfficial=towns[j][0],townCode=towns[j][2],name=name,nameOfficial=official,unitType='combined' if '、' in official else 'village',votes=votes,statistics=stats))
for rows in d.values():
 for r in rows:assert roll[int(r['dept_code'])][str(r['cand_no'])]==r['ticket_num']
for rows in dp.values():
 for r in rows:assert all(roll[int(r['dept_code'])][f]==r[k] for f,k in fields.items())
repo=sys.argv[1] if len(sys.argv)>1 else None
if repo:
 def git(f):return json.loads(subprocess.check_output(['git','-C',repo,'show','HEAD:'+f]))
 formal=git('assets/history-legislative-2001.json')
 turnout=git('assets/history-legislative-turnout-2001.json')['ballots']['regional']
 for j,r in roll.items():
  town=towns[j][1]
  rows=[a for a in formal['rows'] if a['electorate']=='regional' and a['county']=='连江县' and a['town']==town and a['level']=='town']
  assert {str(a['number']):a['votes'] for a in rows}=={n:r[n] for n in ('1','2')}
  assert turnout['town']['连江县'][town]==[r[f] for f in fields]
 assert turnout['county']['连江县']==[sum(r[f] for r in roll.values()) for f in fields]
(p/'corrected-groups.json').write_text(json.dumps(ret,ensure_ascii=False,indent=2)+'\n')
print('9 groups; 18 vote cells; 36 stats; 4 town rollups and county pass; 3 single villages, 6 combined; no allocation.')
