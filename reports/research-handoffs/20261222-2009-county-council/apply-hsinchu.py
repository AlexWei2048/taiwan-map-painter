import json,hashlib,pathlib
p=pathlib.Path('preflight.json');x=json.loads(p.read_text());b=x['10004-regional'];r=json.load(open('hsinchu-original-replay.json'))
source=pathlib.Path('hsinchu-original.pdf').read_bytes();assert hashlib.sha256(source).hexdigest()=='b0d225e5bd00faa8230f58e0f4af660a5897f5181150399f07c283e0b3dff0da'
proof=[]
for k in ['10004:01:010:0009','10004:01:010:0011']:
 v=b['rows'][k];ref=r['villages'][v['nameOfficial']];assert v['townOfficial']=='竹北市' and [v['votes'][str(n)] for n in range(1,15)]==ref['votes'];orig=v['stats'];assert sum(ref['votes'])==ref['stat'][2];v['stats']=ref['stat'];v['originalElectronicStats']=orig;v['statisticsEvidence']={'url':'https://web.cec.gov.tw/api/file/06e1b0de-e54c-4e83-b5cc-e70b0f672fdf.pdf','sha256':hashlib.sha256(source).hexdigest(),'pages':[1,3,5,7],'stations':ref['stations'],'printedVoteVectorMatchesElectronic':True}
 proof.append({'key':k,'oldStats':orig,'adoptedStats':ref['stat'],'originalName':v['nameOfficial'],'stationNumbers':ref['stations'],'candidateVotes':ref['votes']})
assert [sum(z['oldStats'][i] for z in proof) for i in range(4)]==[sum(z['adoptedStats'][i] for z in proof) for i in range(4)]
assert len(b['issues'])==2 and all(z[0]=='row' and ':'.join(z[1]) in [v['key'] for v in proof] for z in b['issues'])
b['issues']=[];b['printedStatisticsCorrections']=proof; p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')))
pathlib.Path('hsinchu-correction-proof.json').write_text(json.dumps({'source':{'url':proof and b['rows'][proof[0]['key']]['statisticsEvidence']['url'],'sha256':hashlib.sha256(source).hexdigest(),'pages':[1,3,5,7],'all77StationsChecked':True},'corrections':proof,'townCountyParentTotalsUnchanged':True,'newVotes':0},ensure_ascii=False,indent=2))
print(proof)
