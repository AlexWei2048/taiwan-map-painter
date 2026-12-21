from pathlib import Path
import sys,json,shutil
root,raw=map(Path,sys.argv[1:])
rd=lambda p:json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,s.count(old));p.write_text(s.replace(old,new))
pr=rd(raw/'proof.json')['65000'];mp=rd(raw/'map-proof.json')['65000'];s=rd(raw/'65000.proposed.json')
assert (pr['villageRows'],pr['candidateVoteCells'],pr['coreStatistics'],mp['unreleasedMatches'])==(1032,6402,4128,1027)
dest=root/'assets/village-elections/2020-legislative-regional/65000.json';assert not dest.exists();shutil.copyfile(raw/'65000.proposed.json',dest)
f=root/'assets/village-elections/manifest.json';m=rd(f);e=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(6703,36209,21)
e['counties'].append(dict(code='65000',name='新北市',file='assets/village-elections/2020-legislative-regional/65000.json',units=1032,villages=1032,towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
e['unitCount']+=1032;e['candidateVoteCells']+=6402;e['parentChecks']+=477
e['coverage'].update(includedCounties=22,scope='、'.join(v['name'] for v in e['counties'])+'；票表可查，地图为历史参考')
e['sourceFiles'].append(dict(url='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',sha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',pages=[3,4,5,6,7],access='record',delivery='official_constituency_split_village_scope',scope='新北市三重區第2/3、新莊區第4/5、板橋區第6/7、中和區第8/9選區'))
write(f,m)
p=root/'reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json';e=rd(p);entries={}
for town,d in pr['exactSplitTowns'].items():
 vals={}
 for k,ls in d['districts'].items():
  rows={('公館里' if (u[0],u[1],u[2],u[3])==('06','65000010','公舘里','0021') else u[2]):u for u in pr['strictRows'] if u[0]==k and u[1]==town}
  assert set(rows)==set(ls)
  vals[k]=dict(originalNamesByVillageCode={u[1]+u[3][1:]:u[2] for n,u in rows.items()},sourceStats=[sum(u[4][-4+i] for u in rows.values()) for i in range(4)])
 entries[town]={'town':d['name'],'code':town,'pdfPages':[3,4,5,6,7],'districts':vals}
e['counties']['65000']={'towns':entries}
write(p,e)
patch('history-village-core.js',"'68000':501","'68000':501,'65000':1027")
patch('scripts/village-reconciliation.cjs',"'10013','66000','10004','64000','67000','63000','68000'].includes(s.countyCode)","'10013','66000','10004','64000','67000','63000','68000','65000'].includes(s.countyCode)")
patch('scripts/village-reconciliation.cjs',"const n='0'+scope,k=","const n=String(scope).padStart(2,'0'),k=")
patch('scripts/village-reconciliation.cjs',"const signedCounty=['10004','64000','67000','63000','68000'].includes(s.countyCode)","const signedCounty=['10004','64000','67000','63000','68000','65000'].includes(s.countyCode)")
for n in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/n;v=p.read_text();old='20261222-regional-split-2020-v2';assert old in v;p.write_text(v.replace(old,'20261222-regional-split-2020-v3'))
patch('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':6047","'2020-legislative-regional':7074")
patch('tests/history-dated-village-map.test.cjs','[6304,23]','[7331,23]')
patch('tests/zhubei-lingya-2020-legislative-village-map-browser.mjs'," ['高雄市'", """ ['新北市','65000','65000020',1032,1027,{'02':16,'03':103}],
 ['新北市','65000','65000050',1032,1027,{'04':75,'05':9}],
 ['新北市','65000','65000010',1032,1027,{'06':65,'07':61}],
 ['新北市','65000','65000030',1032,1027,{'08':76,'09':17}],
 ['高雄市'""")
