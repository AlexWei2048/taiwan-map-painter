import hashlib,json,re,sys,subprocess,unicodedata as U
from pathlib import Path
root,d=map(Path,sys.argv[1:])
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
expected={'1031.pdf':'66deb24afe7b630c22832401784c6cf76707bc4e90242fc67d46346758a32665','1130.pdf':'c1ccc4675d17179cb94d951dade3f37791443d44a81193575e7a9529e143c4c3','yilan107.json':'92d4b7adf16cde316c378d878a1baab42f2194adb6f4d38f981ecd8ed3e72b39'}
assert all(sha(d/f)==h for f,h in expected.items())
changes={}
for f,s in [('1031.pdf',{'高雄市','嘉義市'}),('1130.pdf',{'桃園市','嘉義市','澎湖縣'})]:
    t=U.normalize('NFKC',subprocess.check_output(['pdftotext','-layout',str(d/f),'-'],text=True))
    observed=set(re.findall(r'(?<!\S)([^\s]{2}[市縣])[^\S\n]+(?=\S)',t,re.M))-{'鄉鎮市'}
    assert observed==s,observed
    changes[f]=sorted(observed)
x=json.loads((d/'yilan107.json').read_text())['objects']['10002']['geometries']
geo={(q['properties']['town'],q['properties']['name']):q['properties']['id'] for q in x}
assert len(x)==len(geo)==len(set(geo.values()))==233
refs={}; electorate={}
for f in sorted((root/'assets/village-elections').glob('2018*/10002.json')):
    q=json.loads(f.read_text());assert q['electionDate']=='2018-11-24'
    assert len(q['units'])==233 and all(u['unitType']=='village' for u in q['units'])
    refs[f.parent.name]={}
    for r in q['units']:
        gm=geo[r['townCode'],r['nameOfficial']]
        assert gm.startswith(r['townCode']) and r['sourceCode'] in (gm,gm[:8]+'0'+gm[8:])
        refs[f.parent.name][r['id']]=gm
    assert len(set(refs[f.parent.name].values()))==233
    electorate[f.parent.name]=sum(u['statistics']['registered_voters']>0 for u in q['units'])
assert len(refs)==5
with (d/'proof.json').open('w') as f:json.dump({'electionDate':'2018-11-24','sourceVersion':'2018-11-30','target':'Yilan county 10002 only','archiveHashes':expected,'publishedChangeNotices':{'2018-11-27':'https://www.nlsc.gov.tw/NLSC_Content.aspx?n=11987&sms=11699&s=184452','2018-12-25':'https://www.nlsc.gov.tw/NLSC_Content.aspx?n=11987&sms=11699&s=184486'},'scopeChangeCounties':changes,'upstreamGit':'a97be58c2256a15334bcc0c9357bba76489f880e','topologyBlob':'3305feff5e954bb6335bb38b9d68acf3579f4d25','attribution':'MOI/NLSC historical village geometry, transformed and simplified by Kaz9487 tw-election-atlas; label historical reference only','exactElectionDayBoundary':False,'shards':{k:len(v) for k,v in refs.items()},'withPositiveElectorate':electorate,'limits':'Certain scoped reference, not legal date boundary. Post-date source isolated to Yilan based on neighboring contemporaneous NLSC change ledgers; no generic runtime allowance. Validate no false fills for zero or ineligible reported villages.'},f,ensure_ascii=False,indent=2);f.write('\n')
print({k:len(v) for k,v in refs.items()},electorate)
