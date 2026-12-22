from pathlib import Path
import json,shutil
src=Path(__file__).parent
root=Path('/tmp/isl1271/main')
p=json.load(open(src/'preflight.json'));proof=json.load(open(src/'tv-verified.json'));idx={r[0]:r for r in json.load(open(src/'tv-results-index.json')) if r[1]=='mayor'}
mfile=root/'assets/village-elections/manifest.json';m=json.load(open(mfile));d=next(d for d in m['datasets'] if d['id']=='2010-mayor-regional')
write=lambda f,x:f.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
for c,srcrow in p.items():
 assert proof[c]['matched']==srcrow['votes'] and not proof[c]['differences'] and not proof[c]['extra']
 old,k,u,h,n=idx[srcrow['oldCode']];assert n>0
 file=root/f'assets/village-elections/2010-mayor-regional/{c}.json';x=json.load(open(file))
 tv=dict(url=u,sha256=h,access='record',delivery='same_source_family_crosscheck',sameSourceFamilyAsCEC=True)
 x['provenance'].append(tv);d['sourceFiles'].append(tv)
 x['verification']['taiwanvotes']={'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelsVoteCells':proof[c]['matched'],'catalogCycle':'2009/10'}
 x['verification']['decision']=x['verification']['decision'].replace('；村里原报告代码','；TaiwanVotes 2009/10公开原表全部得票及候选名一致；村里原报告代码')
 write(file,x)
write(mfile,m)
rd=root/'reports/research-handoffs/20261222-2010-five-metro-mayor'
for n in ['tv-verified.json','tv-results-index.json','tv-catalog-matches.json','verify-tv.py','fetch-tv-catalog.py','incorporate-tv.py']:shutil.copyfile(src/n,rd/n)
r=rd/'README.md'
s=r.read_text().replace('TaiwanVotes 2010未列独立公开票表，两个类别直接CSV 404，不冒称三源村里逐票一致。','TaiwanVotes 此届以2009/10届期合并归档，使用公开目录实际链接取得5份原表，9,777票格候选名与得票逐项一致；初次按2010单年命名下载404不代表未收录。政大只在县市层级核验，不冒称三源村里逐票一致。')
r.write_text(s)
