from pathlib import Path
import sys,json,shutil
root,raw=map(Path,sys.argv[1:])
rd=lambda p:json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def patch(path,from_,to_):
 p=root/path
 s=p.read_text();assert s.count(from_)==1,(path,s.count(from_))
 p.write_text(s.replace(from_,to_))
pr=rd(raw/'proof.json')['67000'];mp=rd(raw/'map-proof.json')['67000']
assert (pr['villageRows'],pr['candidateVoteCells'],pr['coreStatistics'],mp['unreleasedMatches'])==(649,3309,2596,646)
s=rd(raw/'67000.proposed.json'); assert len(s['units'])==649 and len(s['historicalReferenceScope']['unitCodes'])==646
dest=root/'assets/village-elections/2020-legislative-regional/67000.json';assert not dest.exists();shutil.copyfile(raw/'67000.proposed.json',dest)
f=root/'assets/village-elections/manifest.json';m=rd(f);e=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(5094,27444,18)
e['counties'].append(dict(code='67000',name='台南市',file='assets/village-elections/2020-legislative-regional/67000.json',units=649,villages=649,towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
e['unitCount']+=649; e['candidateVoteCells']+=3309; e['parentChecks']+=406
e['coverage'].update(includedCounties=19,scope='、'.join(v['name'] for v in e['counties'])+'；票表可查，地图为历史参考')
e['sourceFiles'].append(dict(url='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',sha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',pages=[9,10],access='record',delivery='official_constituency_split_village_scope',scope='臺南市東區：第5選區16里、第6選區29里'))
write(f,m)
p=root/'reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json';e=rd(p)
d=pr['exactSplitTown'];entry={}
for k,ls in d['districts'].items():
 rows={u[2]:u for u in pr['strictRows'] if u[0]==k and u[1]==d['code']}
 assert set(rows)==set(ls)
 entry[k]=dict(originalNamesByVillageCode={u[1]+u[3][1:]:n for n,u in rows.items()},sourceStats=[sum(u[4][-4+i] for u in rows.values()) for i in range(4)])
e['counties']['67000']={'town':d['name'],'code':d['code'],'pdfPages':[9,10],'districts':entry}
write(p,e)
patch('history-village-core.js',"'64000':890","'64000':890,'67000':646")
patch('history-village-core.js'," '01:66000220:0004':", " '02:67000140:0004': ['67000','67000140004','檨林里','檨林里'],\n '01:66000220:0004':")
patch('scripts/village-reconciliation.cjs',"'10004','64000'].includes(s.countyCode)","'10004','64000','67000'].includes(s.countyCode)")
patch('scripts/village-reconciliation.cjs',"(s.countyCode==='10004'||s.countyCode==='64000')&&","['10004','64000','67000'].includes(s.countyCode)&&")
for n in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/n; v=p.read_text(); old='20261222-zhubei-lingya-2020-v1'; assert old in v; p.write_text(v.replace(old,'20261222-zhubei-lingya-tainan-2020-v1'))
patch('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':4446","'2020-legislative-regional':5092")
patch('tests/history-dated-village-map.test.cjs','[4703,23]','[5349,23]')
patch('tests/zhubei-lingya-2020-legislative-village-map-browser.mjs'," ['高雄市'"," ['台南市','67000','67000320',649,646,{'05':16,'06':29}],\n ['高雄市'")
