"""Build the local isolated public-data candidate against the prior accepted tree."""
import sys,json,shutil
from pathlib import Path
root,staged=map(Path,sys.argv[1:3])
read=lambda p:json.loads(p.read_text())
def blob(p,d):p.unlink();p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
shards={c:read(staged/(c+'.proposed.json')) for c in ('10013','66000')}
m=root/'assets/village-elections/manifest.json'; d=read(m); e=next(x for x in d['datasets'] if x['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(2935,14225,14)
assert all(s['countyCode']==c for c,s in shards.items())
for c,s in shards.items():
 file=f'assets/village-elections/2020-legislative-regional/{c}.json'
 assert not (root/file).exists() and all(x['code']!=c for x in e['counties'])
 shutil.copyfile(staged/(c+'.proposed.json'),root/file)
 e['counties'].append(dict(code=c,name=s['county'],file=file,units=len(s['units']),villages=sum(u['unitType']=='village' for u in s['units']),towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
 e['unitCount']+=len(s['units']); e['candidateVoteCells']+=sum(len(u['votes']) for u in s['units'])
e['parentChecks']+=750
e['coverage'].update(includedCounties=16,scope='、'.join(x['name'] for x in e['counties'])+'；票表可查，地图为历史参考')
e['sourceFiles'].append(dict(url='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',sha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',pages=[8,9,13],access='record',delivery='official_constituency_town_scope',scope='台中8区、屏东2区'))
assert (e['unitCount'],e['candidateVoteCells'])==(4011,20847)
blob(m,d)
def replace(file,old,new):
 f=root/file; s=f.read_text(); assert s.count(old)==1,(file,old,s.count(old))
 f.unlink();f.write_text(s.replace(old,new))
line="const central2020Reference = Object.freeze({'10005':264,'10008':237,'10014':132,'10017':157,'10018':114,'10020':84,'10007':589,'10009':386,'10010':351});"
replace('history-village-core.js',line,line.replace("'10010':351","'10010':351,'10013':434,'66000':621"))
replace('history-village-core.js'," '03:10007240:0011': ['10007','10007240011','台西村','臺西村'],"," '03:10007240:0011': ['10007','10007240011','台西村','臺西村'],\n '01:66000220:0004': ['66000','66000220004','龜壳里','龜売里'],")
replace('scripts/village-reconciliation.cjs',"['10005','10008','10014','10017','10018','10020','10007','10009','10010'].includes(s.countyCode)","['10005','10008','10014','10017','10018','10020','10007','10009','10010','10013','66000'].includes(s.countyCode)")
for file in ('index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs'):
 f=root/file;s=f.read_text(); old='20261222-central-west-2020-v1';assert old in s
 f.unlink();f.write_text(s.replace(old,'20261222-pingtung-taichung-2020-v1'))
