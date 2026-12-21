import json,sys,hashlib,collections as C,subprocess,re
from pathlib import Path
root,shard,pdf,out=map(Path,sys.argv[1:])
read=lambda p:json.loads(p.read_text())
asset='assets/village-history/2022-11-18/10020.json'
p=root/asset
cfg=next(v for v in read(root/'assets/village-geography.json')['versions'] if v['version']=='atlas-111-local-2022')
hashf=lambda pp:hashlib.sha256(pp.read_bytes()).hexdigest()
assert cfg['date']=='2022-11-18' and cfg['countyFiles']['10020']==asset and cfg['renderSHA256ByCounty']['10020']==hashf(p)
assert cfg.get('exactElectionDayBoundary')==False
d=read(shard); ref=read(p)
assert (d['office'],d['electionDate'],d['ballot'],d['countyCode'])==('council','2022-11-26','regional','10020')
official={(r['townId'],r['nameOfficial']):r for r in ref}
m=read(root/'assets/village-elections/2022-mayor-regional/10020.json')
# The December mayor ballot is a second roster check only. Its counts/dates never enter the council join.
key=lambda r:(r['townCode'],'磚磘里' if r['townCode']=='10020020' and r['nameOfficial']=='磚\ue008里' else r['nameOfficial'])
assert set(official)=={key(u) for u in m['units']}=={key(u) for u in d['units']}
assert len(official)==len(ref)==len(m['units'])==len(d['units'])==84
refs={};aliases={}
for u in d['units']:
    f=official[key(u)]
    assert f['county']==u['county'] and f['id'].startswith(u['townCode']) and f['d']
    assert (u['townCode'],u['districtCode']) in [('10020010','01'),('10020020','02')]
    refs[u['id']]=f['id']
    if u['nameOfficial']!=f['nameOfficial']:aliases[u['id']]=[u['countyCode'],f['id'],u['nameOfficial'],f['nameOfficial']]
assert len(set(refs.values()))==84 and len(aliases)==1
assert hashf(pdf)=='61f277ab2c72baf8459175fba429080c6857076756b9a45600d605342dfc6c8e'
text=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
pieces=C.defaultdict(list)
for line in text.splitlines():
    m0=re.match(r'^\s*磚磘里\s+(010[567])\s+(.+)$',line)
    if m0:
        v=[int(i.replace(',','')) for i in re.findall(r'[0-9,]+',m0[2])]
        pieces[m0[1]].append(v)
assert set(pieces)=={'0105','0106','0107'} and all([len(x) for x in p0]==[13,9,9] for p0 in pieces.values())
row=next(u for u in d['units'] if u['id']=='10:020:02:020:0018')
votes=[sum(v) for v in zip(*(p0[0]+p0[1] for p0 in pieces.values()))]
stats={n:sum(p0[2][i] for p0 in pieces.values()) for n,i in [('registered_voters',6),('ballots_cast',2),('valid_votes',0),('invalid_votes',1)]}
assert votes==[v for _,v in row['votes']] and stats==row['statistics']
by=C.Counter(r['townCode'] for r in d['units'])
out.write_text(json.dumps({'electionDate':d['electionDate'],'scope':by,'historicalReferenceScope':{'version':cfg['version'],'date':cfg['date'],'unitCodes':refs},'geometry':{'path':asset,'sha256':hashf(p),'exactElectionDayBoundary':False},'officialReturns':{'url':'https://web.cec.gov.tw/api/file/05b1503f-ad56-43c1-8ac6-c9380450c85c.pdf','sha256':hashf(pdf),'starVillagePrintedStationNos':sorted(pieces),'candidateVotesCompared':len(votes),'statisticsCompared':stats},'officialBulletin':'https://web.cec.gov.tw/cyec/article/37224','scopedAliases':aliases,'noVoteTransfer':True},ensure_ascii=False,indent=2)+'\n')
print(by,aliases)
