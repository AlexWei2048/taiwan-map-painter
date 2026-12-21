import sys,json,shutil
from pathlib import Path
root,raw,staged=map(Path,sys.argv[1:4])
read=lambda p:json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
p='reports/research-handoffs/20261222-2020-zhubei-lingya-regional'; d=root/p; d.mkdir(exist_ok=True)
proof=read(raw/'proof.json'); maps=read(raw/'map-proof.json')
scope=dict(schemaVersion=1,date='2020-01-11',bulletin='https://web.cec.gov.tw/api/file/3ee135ba-c9d2-493b-a6f5-f742a7047f43.pdf',noticeNumber='1083150480',bulletinSha256='8cbde7795009e0d21ab2bd0871ff7dc3c8850237dc61b259f615f3a6bb3ff038',counties={})
for c,s in proof.items():
 h=s['exactSplitTown']; one={}; t=h['code']
 for k,ls in h['districts'].items():
  rows={u[2]:u for u in s['strictRows'] if u[0]==k and u[1]==t}
  assert set(rows)==set(ls)
  one[k]=dict(originalNamesByVillageCode={u[1]+u[3][1:]:n for n,u in rows.items()},sourceStats=[sum(u[4][-4+i] for u in rows.values()) for i in range(4)])
 scope['counties'][c]={'town':h['name'],'code':t,'pdfPages':[10,11] if c=='64000' else [11],'districts':one}
write(d/'exact-split-scope.json',scope)
m=root/'assets/village-elections/manifest.json'; dat=read(m); e=next(z for z in dat['datasets'] if z['id']=='2020-legislative-regional')
assert (e['unitCount'],e['candidateVoteCells'],e['coverage']['includedCounties'])==(4011,20847,16)
for c in ('10004','64000'):
 f=f'assets/village-elections/2020-legislative-regional/{c}.json';assert not (root/f).exists()
 s=read(staged/(c+'.proposed.json')); assert s['countyCode']==c
 shutil.copyfile(staged/(c+'.proposed.json'),root/f)
 e['counties'].append(dict(code=c,name=s['county'],file=f,units=len(s['units']),villages=len(s['units']),towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
 e['unitCount']+=len(s['units']);e['candidateVoteCells']+=sum(len(u['votes']) for u in s['units'])
e['parentChecks']+=631
e['coverage'].update(includedCounties=18,scope='、'.join(v['name'] for v in e['counties'])+'；票表可查，地图为历史参考')
assert (e['unitCount'],e['candidateVoteCells'])==(5094,27444)
e['sourceFiles'].append(dict(url=scope['bulletin'],sha256=scope['bulletinSha256'],pages=[10,11],access='record',delivery='official_constituency_split_village_scope',scope='高雄市苓雅區8里／61里、新竹縣竹北市12里／19里'))
write(m,dat)
def patch(path,src,dst,n=1):
 a=root/path; s=a.read_text(); assert s.count(src)==n,(str(path),src,s.count(src))
 a.write_text(s.replace(src,dst))
a=root/'history-village-core.js';s=a.read_text()
assert "'66000':619" in s
a.write_text(s.replace("'66000':619","'66000':619,'10004':189,'64000':890"))
patch('scripts/village-reconciliation.cjs',"'10013','66000'].includes(s.countyCode)","'10013','66000','10004','64000'].includes(s.countyCode)")
st='''   if(modes.size!==1||new Set(group.map(u=>u.districtCode)).size!==1||!group.every(u=>modes.has(x+'第'+u.districtCode+'选区'))){'''
guard='''   const splitEvidence=(s.countyCode==='10004'||s.countyCode==='64000')&&
      read('''+repr(p+'/exact-split-scope.json')+''',p=>JSON.parse(fs.readFileSync(p))).counties[s.countyCode];
   if(splitEvidence&&splitEvidence.town===town){
    const keys=Object.keys(splitEvidence.districts);
    const all=Array.from(new Set(group.map(u=>u.districtCode))).sort();
    if(all.join()!==keys.join()||keys.length!==2||modes.size!==keys.length||keys.some(n=>!modes.has(x+'第'+n+'选区'))||
       group.some(u=>u.townCode!==splitEvidence.code||u.unitType!=='village')){
     issues.push({scope:town,field:'signed_split_town_scope',state:'conflict'});continue;
    }
    for(const n of keys){
     const expected=splitEvidence.districts[n],part=group.filter(u=>u.districtCode===n);
     const actualCodes=new Set();
     for(const u of part){
      const exact=u.townCode+u.originalReportingCode.slice(1);
      if(actualCodes.has(exact)||expected.originalNamesByVillageCode[exact]!==u.nameOfficial)
       issues.push({scope:u.id,field:'signed_split_village_scope',state:'conflict'});
      actualCodes.add(exact);
     }
     if(actualCodes.size!==Object.keys(expected.originalNamesByVillageCode).length)
       issues.push({scope:town+'#'+n,field:'signed_split_village_coverage',state:'conflict'});
     const partScope=x+'第'+n+'选区';
     record(town+'#'+n,part,stats(expected.sourceStats),Object.fromEntries(returns.filter(r=>r.district===partScope).map(r=>[r.number,r.votes])));
    }
    // Four administrative statistics may combine; candidate numbers cannot cross ballot scopes.
    record(town,group,stats(summary),null);
    continue;
   }
'''
patch('scripts/village-reconciliation.cjs',st,guard+st)
for file in ('index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs'):
 a=root/file;s=a.read_text(); old='20261222-pingtung-taichung-2020-v1';assert old in s
 a.write_text(s.replace(old,'20261222-zhubei-lingya-2020-v1'))
patch('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':3367","'2020-legislative-regional':4446")
patch('tests/history-dated-village-map.test.cjs','[3624,23]','[4703,23]')
