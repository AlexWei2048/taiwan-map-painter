import json,sys
from pathlib import Path
e=json.loads(Path(__file__).with_name('evidence.json').read_text())
old=json.loads(Path(sys.argv[1]).read_text())
assert old['sourceSha256']==e['source']['sha256'] and e['source']['pdfPage']==43
result=[]
before=[]
for town in old['raw']:
    town_total=[0,0]
    for poll,a,b in town['polls']:
        before.append([a,b])
        if (town['town'],poll)==('北竿乡','塘岐、后沃村'):
            assert [a,b]==[r['oldPrinted'] for r in e['changes']]
            a,b=[r['newPrinted'] for r in e['changes']]
            assert a+b==e['pollValidBeforeAndAfter']
        town_total[0]+=a
        town_total[1]+=b
    result.append(town_total)
assert [sum(x) for x in zip(*before)]==e['rawCountyTotals']
assert result[1]==e['correctedBeiganTotals']
assert result==[x[1] for x in old['regionalTownProfiles']]
assert [sum(x) for x in zip(*result)]==e['correctedCountyTotals']==old['countyRegionalOfficial']['candidateVotes']
assert sum(e['correctedCountyTotals'])==e['officialCounty']['valid']
print('OK: p43 erratum; 13 stations; Beigan 249/278; county 1159/1648')
