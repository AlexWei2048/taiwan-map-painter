from pathlib import Path
import re
updates={}
def change(path,old,new):
 p=Path(path)
 data=updates.get(p) or p.read_text()
 if data.count(old)!=1:raise ValueError((path,old))
 updates[p]=data.replace(old,new)
core='history-village-core.js'
ui='history-villages.js'
change(core,'return{supplementalPlan,','''// Preserve the source rows for reconciliation, including the 84 zero placeholders.
function reportingUnits(s){
 return chiayi2024Totals(s)?s.units.filter(u=>u.unitType==='combined'):s.units;
}
return{reportingUnits,supplementalPlan,''')
change(ui,'units=shards.flatMap(s=>s.units.map(u=>','units=shards.flatMap(s=>C.reportingUnits(s).map(u=>')
change(ui,'let units=entry?(await shard(entry)).units.filter','let units=entry?C.reportingUnits(await shard(entry)).filter')
change(ui,"return label+' · 非投票日法定边界';","""const gaps=[];
 if(maps.some(g=>g?.status==='read_failure'))gaps.push('部分图资读取失败');
 if(maps.some(g=>g?.status==='boundary_pending'))gaps.push('部分边界待核');
 return [label,...gaps,'非投票日法定边界'].join(' · ');""")
change(ui,'const revision=[','''const revision=entry.file.startsWith('assets/village-elections/2024-legislative-party/')?'?v=20261226-party-check1':[''')
change('history-loader.js',' function createHistoryLoader(',''' for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-chiayi2024-rows1';
 function createHistoryLoader(''')
p=Path('index.html')
old=re.search(r'history-loader.js\?v=[^"]+',p.read_text()).group()
change(str(p),old,old+'-chiayi2024-rows1')
anchor=' const {units,matches,d}=loaded,scopeNotes=document.createDocumentFragment();'
change(ui,anchor,anchor+"""
 const party2024=loaded.panels?.find(p=>p.ballot==='party')?.data||loaded;
 if(party2024.d.year===2024&&party2024.d.office==='legislative'&&party2024.d.ballot==='party'){
  const groups=party2024.units.filter(u=>u.unitType==='combined'&&(!state.town||u.townCode===state.town));
  const pair=groups.find(u=>u.id==='10:008:01:090:0A01'&&u.name==='新城村、共和村');
  if(pair&&(!state.unit||['新城村','共和村',pair.name].includes(units.find(u=>u.id===state.unit)?.name)))
   scopeNotes.append(note('鱼池乡政党票：新城村、共和村的着色只含各自单列票。另有两村合报的有效票 '+pair.statistics.valid_votes+' 张，未分摊到村。'));
  const city=groups.filter(u=>u.countyCode==='10020'&&u.nameOfficial==='各里平地、山地原住民');
  if(city.length)scopeNotes.append(note('嘉义市政党票：各里着色只含单列票。'+city.map(u=>u.town+'另有合报有效票 '+u.statistics.valid_votes+' 张').join('，')+'，未分摊到里。'));
 }
""")
for p,data in updates.items():p.write_text(data)
