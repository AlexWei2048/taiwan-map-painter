from pathlib import Path
import re
if not __debug__:raise RuntimeError('Run without -O')
updates={}
def change(file,old,new):
 p=Path(file);data=updates.get(p,p.read_text())
 assert data.count(old)==1,old
 updates[p]=data.replace(old,new)
ui='history-villages.js'
anchor=" if(u.sourceGrain==='explicit_station_village_mapping')return files.find(p=>p.file?.includes('/chiayi/prof.csv'))||null;"
change(ui,anchor,""" // The 2022 township D1 source already identifies each village subtotal.
 if(shard.year===2022&&shard.electionDate==='2022-11-26'&&shard.office==='township'&&shard.ballot==='regional'&&
    u.sourceGroup==='D1'&&u.sourceGrain==='explicit_station_village_mapping'){
  return files.find(p=>p.file==='sources/villages/raw/2022/township/D1/elctks.csv.gz'&&
   p.sha256==='8c489ef0d28d2bc03323c373a609cee8bf78982924ded2a7d1abb792504aeaf9'&&
   p.url==='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/2022-111%E5%B9%B4%E5%9C%B0%E6%96%B9%E5%85%AC%E8%81%B7%E4%BA%BA%E5%93%A1%E9%81%B8%E8%88%89/D1/elctks.csv')||null;
 }
"""+anchor)
anchor="async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision="
change(ui,anchor,anchor+"entry.file.startsWith('assets/village-elections/2022-township-regional/')?'?v=20261226-town13':")
a=' function createHistoryLoader('
change('history-loader.js',a," versions['history-villages.js']+='-town13-source1';\n"+a)
old=re.search(r'history-loader.js\?v=[^"]+',Path('index.html').read_text()).group()
change('index.html',old,old+'-town13-source1')
audit='scripts/village-evaluation.cjs'
key=" const source=Object.fromEntries(['nccu','taiwanvotes','cec'].map(k=>[k,s.verification?.[k]?.status||'unchecked']));"
change(audit,key,key+"""
 // These legacy shards store archive members in provenance and the derived
 // comparison in a separate ledger. Expose only source access, never upgrade
 // coverage, independence, geometry or task state.
 if(s.year===2022&&s.electionDate==='2022-11-26'&&s.office==='council'&&s.nature==='regular'&&
    s.verification?.status==='source_and_official_town_and_district_reconciled'){
  const family={regional:'T1',plains:'T2',mountain:'T3'}[s.ballot];
  const branch=['63000','64000','65000','66000','67000','68000'].includes(s.countyCode)?'prv':'city';
  const prefix='votedata/votedata/voteData/2022-111年地方公職人員選舉/'+family+'/'+branch+'/';
  const hash=x=>/^[a-f0-9]{64}$/.test(x||'');
  if(family&&!s.verification.cec&&s.provenance?.some(p=>p.delivery==='official_structured_village_as_published'&&
     p.access==='record'&&p.sha256==='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'&&
     p.url==='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'&&
     ['elbase','elcand','elprof','elctks'].every(k=>p.members?.some(m=>m.path===prefix+k+'.csv'&&hash(m.sha256)))))source.cec='record';
  if(s.verification.nccu==='independent_village_original_unavailable_in_this_run')source.nccu='unavailable';
  if(s.verification.taiwanvotes==='same_cec_derivative_crosscheck'&&
     s.verification.taiwanvotesEvidence==='reports/research-handoffs/20261222-2022-council-aliases-next/council22-taiwanvotes-evidence.json'){
   const evidence=require('../reports/research-handoffs/20261222-2022-council-aliases-next/council22-taiwanvotes-evidence.json');
   const row=evidence.files[s.ballot+'-'+s.countyCode];
   if(row&&hash(row.sha256)&&row.url?.startsWith('https://www.taiwanvotes.tw/data/csv/')&&evidence.numericDifferences===0&&
      row.literal+row.matchesAfterVillageGlyphTranscription===s.units.reduce((n,u)=>n+u.votes.length,0))
    source.taiwanvotes='same_cec_derivative_crosscheck';
  }
 }
""")
for p,v in updates.items():p.write_text(v)
