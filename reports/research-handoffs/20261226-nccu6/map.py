from pathlib import Path
import re
changes={}
def change(f,a,b):
 p=Path(f);s=changes.get(p,p.read_text())
 if s.count(a)!=1:raise ValueError(a)
 changes[p]=s.replace(a,b)
ui='history-villages.js'
anchor=" const party2024=loaded.panels?.find(p=>p.ballot==='party')?.data||loaded;"
change(ui,anchor,""" // Shared returns are additional votes. Never assign them to a single polygon.
 const direct2024=loaded.panels?.find(p=>p.ballot==='regional')?.data||loaded;
 if(direct2024.d.year===2024&&direct2024.d.ballot==='regional'&&['legislative','president'].includes(direct2024.d.office)){
  const t=direct2024.d.office==='president'?'台湾地区领导人':'区域民代';
  const grouped=direct2024.units.filter(u=>u.unitType==='combined'&&(!state.town||state.town===u.townCode));
  const fish=grouped.find(u=>u.countyCode==='10008'&&u.id==='10:008:01:090:0A01'&&u.nameOfficial==='新城村、共和村');
  if(fish&&(!state.unit||['新城村','共和村',fish.name].includes(units.find(u=>u.id===state.unit)?.name)))
   scopeNotes.append(note('鱼池乡'+t+'选举：新城村、共和村的着色只含单列票。两村另有合报有效票 '+fish.statistics.valid_votes+' 张，未分摊到村。'));
  const city=grouped.filter(u=>u.countyCode==='10020'&&u.nameOfficial==='各里平地、山地原住民'&&u.statistics.valid_votes>0);
  if(city.length)scopeNotes.append(note('嘉义市'+t+'选举：各里着色只含单列票。'+city.map(u=>u.town+'另有合报有效票 '+u.statistics.valid_votes+' 张').join('，')+'，未分摊到里。'));
 }
"""+anchor)
a='async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision='
change(ui,a,a+" /^assets[/]village-elections[/]2024-president-regional[/](10017|10018|10020|09020|09007|10008)[.]json$/.test(entry.file)?'?v=20261226-nccu6':")
a=' function createHistoryLoader('
change('history-loader.js',a," versions['history-villages.js']+='-nccu6-v1';\n"+a)
a=re.search(r'history-loader.js\?v=[^"]+',Path('index.html').read_text()).group()
change('index.html',a,a+'-nccu6-v1')
for f,data in changes.items():f.write_text(data)
