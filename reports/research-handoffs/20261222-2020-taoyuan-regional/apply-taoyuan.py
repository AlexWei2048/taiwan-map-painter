from pathlib import Path
import sys,json,shutil
root,raw=map(Path,sys.argv[1:])
rd=lambda p:json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,s.count(old));p.write_text(s.replace(old,new))
pr=rd(raw/'proof.json')['68000'];mp=rd(raw/'map-proof.json')['68000'];s=rd(raw/'68000.proposed.json')
assert (pr['villageRows'],pr['candidateVoteCells'],pr['coreStatistics'],mp['unreleasedMatches'])==(504,2299,2016,501)
dest=root/'assets/village-elections/2020-legislative-regional/68000.json';assert not dest.exists();shutil.copyfile(raw/'68000.proposed.json',dest)
f=root/'assets/village-elections/manifest.json';m=rd(f);e=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(6199,33910,20)
e['counties'].append(dict(code='68000',name='桃园市',file='assets/village-elections/2020-legislative-regional/68000.json',units=504,villages=504,towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
e['unitCount']+=504;e['candidateVoteCells']+=2299;e['parentChecks']+=188
e['coverage'].update(includedCounties=21,scope='、'.join(v['name'] for v in e['counties'])+'；票表可查，地图为历史参考')
e['sourceFiles'].append(dict(url='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',sha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',pages=[7,8],access='record',delivery='official_constituency_split_village_scope',scope='桃園市桃園區第1/4選區、中壢區第3/6選區'))
write(f,m)
p=root/'reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json';e=rd(p);entries={}
for town,d in pr['exactSplitTowns'].items():
 vals={}
 for k,ls in d['districts'].items():
  rows={u[2]:u for u in pr['strictRows'] if u[0]==k and u[1]==town}
  assert set(rows)==set(ls)
  vals[k]=dict(originalNamesByVillageCode={u[1]+u[3][1:]:n for n,u in rows.items()},sourceStats=[sum(u[4][-4+i] for u in rows.values()) for i in range(4)])
 entries[town]={'town':d['name'],'code':town,'pdfPages':[7,8],'districts':vals}
e['counties']['68000']={'towns':entries}
write(p,e)
patch('history-village-core.js',"'63000':454","'63000':454,'68000':501")
patch('scripts/village-reconciliation.cjs',"'10013','66000','10004','64000','67000','63000'].includes(s.countyCode)","'10013','66000','10004','64000','67000','63000','68000'].includes(s.countyCode)")
patch('scripts/village-reconciliation.cjs',"const signedCounty=['10004','64000','67000','63000'].includes(s.countyCode)","const signedCounty=['10004','64000','67000','63000','68000'].includes(s.countyCode)")
for n in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/n;v=p.read_text();old='20261222-regional-split-2020-v1';assert old in v;p.write_text(v.replace(old,'20261222-regional-split-2020-v2'))
patch('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':5546","'2020-legislative-regional':6047")
patch('tests/history-dated-village-map.test.cjs','[5803,23]','[6304,23]')
patch('tests/zhubei-lingya-2020-legislative-village-map-browser.mjs'," ['高雄市'", """ ['桃园市','68000','68000010',504,501,{'01':13,'04':66}],
 ['桃园市','68000','68000020',504,501,{'03':73,'06':12}],
 ['高雄市'""")
