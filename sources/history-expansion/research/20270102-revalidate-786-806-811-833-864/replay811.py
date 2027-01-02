from pathlib import Path
import json,gzip,hashlib,xlrd,collections,re
J=lambda p:json.load(open(p));main=Path('main');p=J(main/'reports/pr-backlog/20261223-pr811-hsinchu-four-town-archive-closure-proof.json')
raw=gzip.decompress((main/'sources/pr-archive/printed-batch2/822/cec-hsinchu-county-table-3-2.xls.gz').read_bytes());assert hashlib.sha256(raw).hexdigest()==p['originalArchive']['workbookSha256']
assert hashlib.sha256(Path('external/811-amendment.pdf').read_bytes()).hexdigest()==p['sourceAmendment']['sha256']
assert Path('external/811-amendment.pdf').read_bytes()==(main/'sources/villages/2026-hsinchu-indigenous-amendment-811/official-amendment-original.pdf').read_bytes()
w=xlrd.open_workbook(file_contents=raw);used=set();out=[]
num=lambda x:int(str(x).replace(',',''))
K=['valid_votes','invalid_votes','ballots_cast','registered_voters']
for u in p['evidence']['rows']:
 b=u['ballot'];cid=u['contestId'];sh=w.sheet_by_name('第'+str(int(cid.split(':')[-1]))+'選舉區');headers=sh.row_values(2);lookup={str(c['number']):c['id'] for c in J(main/f'assets/village-elections/2026-council-{b}/10004.json')['candidates'] if c['contestId']==cid};cids={i:lookup[z.split('\n')[0]] for i,z in enumerate(headers) if i>=3 and z and str(z).split('\n')[0].isdigit()};N=len(cids)
 votes=collections.Counter({k:0 for k in cids.values()});stats=collections.Counter({k:0 for k in K});members=set();rows=[]
 for st in u['stationIds']:
  assert (cid,st) not in used;used.add((cid,st));rows0=[i for i in range(5,sh.nrows) if str(sh.cell_value(i,2)).strip().zfill(4)==st];assert len(rows0)==1
  i=rows0[0];r=sh.row_values(i);label=[str(r[1]).strip()];n=i+1
  while n<sh.nrows and not str(sh.cell_value(n,2)).strip() and str(sh.cell_value(n,1)).strip():
   label.append(str(sh.cell_value(n,1)).strip());n+=1
  assert u['town']!='新埔鎮' and st not in p['sourceAmendment']['stations']
  members.update(v for a in label for v in re.split('、',a) if v)
  votes.update({k:num(r[i]) for i,k in cids.items()});stats.update({k:num(r[i]) for k,i in zip(K,[3+N,4+N,5+N,9+N])});rows.append([st,i+1,label])
 assert members==set(u['members']),(u['members'],members)
 assert dict(votes)==u['votes'] and dict(stats)==u['statistics'],u['key']
 if u['type']=='village':
  rawu=next(x for x in J(main/u['target'])['units'] if x['id']==u['key']);assert rawu['nameOfficial']==u['members'][0] and rawu['townOfficial']==u['town'] and rawu['contestId']==cid and set(rawu['stationIds'])==set(u['stationIds']) and dict(rawu['votes'])==u['votes'] and rawu['statistics']==u['statistics']
  assert rawu['unitType']=='village'
 else:
  f='assets/village-precincts/2026-council-reporting-10004-'+b+('-811-original.json' if b=='plains' else '-777-original.json')
  rawu=next(x for x in J(main/f)['units'] if x['reportingKey']==u['key']);assert set(rawu['originalMembers'])==members and rawu['statisticsAfter']==u['statistics'] and rawu['candidateVotesControlOnly']==u['votes'] and rawu['unitId'] is None and rawu['allocateToMemberVillage'] is False
 out.append(dict(key=u['key'],type=u['type'],ballot=b,stationRows=rows,statistics=dict(stats),votes=dict(votes),members=sorted(members)))
assert len(out)==23 and len(used)==37 and sum(len(x['votes']) for x in out)==79
print(json.dumps(dict(groups=len(out),stationBallotRows=len(used),stats=92,voteCells=79,wholeGroups=sum(x['type']!='village' for x in out),rows=out),ensure_ascii=False))
