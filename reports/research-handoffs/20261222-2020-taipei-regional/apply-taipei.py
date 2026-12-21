from pathlib import Path
import sys,json,shutil
root,raw=map(Path,sys.argv[1:])
rd=lambda p:json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,s.count(old));p.write_text(s.replace(old,new))
pr=rd(raw/'proof.json')['63000'];mp=rd(raw/'map-proof.json')['63000'];s=rd(raw/'63000.proposed.json')
assert (pr['villageRows'],pr['candidateVoteCells'],pr['coreStatistics'],mp['unreleasedMatches'])==(456,3157,1824,454)
dest=root/'assets/village-elections/2020-legislative-regional/63000.json';assert not dest.exists();shutil.copyfile(raw/'63000.proposed.json',dest)
f=root/'assets/village-elections/manifest.json';m=rd(f);e=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(5743,30753,19)
e['counties'].append(dict(code='63000',name='台北市',file='assets/village-elections/2020-legislative-regional/63000.json',units=456,villages=456,towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
e['unitCount']+=456;e['candidateVoteCells']+=3157;e['parentChecks']+=266
e['coverage'].update(includedCounties=20,scope='、'.join(v['name'] for v in e['counties'])+'；票表可查，地图为历史参考')
e['sourceFiles'].append(dict(url='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',sha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',pages=[1,2,3],access='record',delivery='official_constituency_split_village_scope',scope='臺北市士林區第1/2選區、松山區第3/7選區、中正區第5/8選區'))
write(f,m)
p=root/'reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json';e=rd(p);entries={}
for town,d in pr['exactSplitTowns'].items():
 vals={}
 for k,ls in d['districts'].items():
  rows={u[2]:u for u in pr['strictRows'] if u[0]==k and u[1]==town}
  assert set(rows)==set(ls)
  vals[k]=dict(originalNamesByVillageCode={u[1]+u[3][1:]:n for n,u in rows.items()},sourceStats=[sum(u[4][-4+i] for u in rows.values()) for i in range(4)])
 entries[town]={'town':d['name'],'code':town,'pdfPages':[1,2,3],'districts':vals}
e['counties']['63000']={'towns':entries}
write(p,e)
patch('history-village-core.js',"'67000':646","'67000':646,'63000':454")
patch('scripts/village-reconciliation.cjs',"'10013','66000','10004','64000','67000'].includes(s.countyCode)","'10013','66000','10004','64000','67000','63000'].includes(s.countyCode)")
patch('scripts/village-reconciliation.cjs',"""   const splitEvidence=['10004','64000','67000'].includes(s.countyCode)&&
      read('reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json',p=>JSON.parse(fs.readFileSync(p))).counties[s.countyCode];""","""   const signedCounty=['10004','64000','67000','63000'].includes(s.countyCode)&&
      read('reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json',p=>JSON.parse(fs.readFileSync(p))).counties[s.countyCode];
   const splitEvidence=signedCounty?.towns?Object.values(signedCounty.towns).find(x=>x.town===town):signedCounty;""")
for n in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/n;v=p.read_text();old='20261222-zhubei-lingya-tainan-2020-v1';assert old in v;p.write_text(v.replace(old,'20261222-regional-split-2020-v1'))
patch('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':5092","'2020-legislative-regional':5546")
patch('tests/history-dated-village-map.test.cjs','[5349,23]','[5803,23]')
patch('tests/zhubei-lingya-2020-legislative-village-map-browser.mjs'," ['高雄市'", """ ['台北市','63000','63000110',456,454,{'01':13,'02':38}],
 ['台北市','63000','63000010',456,454,{'03':20,'07':13}],
 ['台北市','63000','63000050',456,454,{'05':21,'08':10}],
 ['高雄市'""")
