import csv, gzip, json, re, hashlib
from collections import defaultdict,Counter
from pathlib import Path
J=lambda f:json.loads(Path(f).read_text())
sources=J('sources.json')
for n in ['平地.csv','山地.csv','deptLi.json']:
    assert hashlib.sha256(Path(n).read_bytes()).hexdigest()==sources[n]['sha256'], n
research=json.load(gzip.open('807-village.gz','rt'))
official=[x for parcel in J('control.json') for x in parcel]
registration={r['candidacy_id']:(r['contest_id'],r['ballot_number']) for r in J('candidate-registration.json')}
raw={}
for f in ['平地.csv','山地.csv']:
    raw[f]={i:r for i,r in enumerate(csv.DictReader(open(f,encoding='utf-8-sig')),2)}
def key(contest,town,members):return contest,town,tuple(members)
tracked=defaultdict(list)
for r in research:
    tracked[key(r['contestId'],r['town'],r['memberVillages'])].append(r)
cec=defaultdict(list)
for town in J('deptLi.json')['depts']:
    for v in town['lis']: cec[(town['deptName'],v['liName'])].append('10002'+town['deptCode']+v['liCode'])
paths=defaultdict(list)
for g in J('geometry.json'): paths[g['id']].append(g)
matched=[]; blocks=[]; st=Counter()
for contest,town,names,votes,stat,reportKey,scope in official:
    if scope!='original_single_village_reporting_unit' or len(names)!=1: continue
    name,=names
    rs=tracked[key(contest,town,names)]
    if len(rs)!=1:
        blocks.append([contest,town,name,'research_scope_nonunique',len(rs)]);continue
    r,=rs
    if r['mappingStatus']=='candidate_tally_disagrees_with_scope_aggregation':
        blocks.append([contest,town,name,'research_marked_conflict']);continue
    if r['candidateVotes']!=votes or set(r['originalCsvRows'])!=set(votes):
        blocks.append([contest,town,name,'candidate_mismatch']);continue
    direct=[]
    for cid,n in votes.items():
        sr=r['originalCsvRows'][cid]; row=raw[r['originalCsvFile']][sr]
        scope_code=str(int(re.search(r'第(\d+)選舉區$',row['選區']).group(1)))
        assert row['縣市']=='宜蘭縣' and row['鄉鎮市區']==town and row['村里']==name and scope_code==contest.split(':')[-1],(row,r)
        assert registration[cid]==(contest,row['號次']) and int(row['得票數'].replace(',',''))==n,(row,r)
        direct.append([cid,n,sr])
    assert sum(votes.values())==stat['valid_votes'] and stat['registered_voters']>=stat['ballots_cast']==stat['valid_votes']+stat['invalid_votes']
    codes=cec[(town,name)]
    ref=None
    if len(codes)==1 and r['officialVillageCodes']==codes and len(paths[codes[0]])==1:
        geom=paths[codes[0]][0]
        assert geom['townId']==codes[0][:8] and len(geom['d']) and len(geom['box'])==4
        ref=codes[0]
    matched.append(dict(ballot=r['electorate'],contest=contest,town=town,name=name,reportingKey=reportKey,votes=direct,stats=stat,refCode=ref))
    b=r['electorate'];st[b+'_units']+=1;st[b+'_votes']+=len(direct);st[b+'_ref']+=bool(ref)
print(dict(st)); print('blocked',blocks)
Path('reconcile-result.json').write_text(json.dumps({'stats':st,'matched':matched,'blocked':blocks},ensure_ascii=False,separators=(',',':'))+'\n')
