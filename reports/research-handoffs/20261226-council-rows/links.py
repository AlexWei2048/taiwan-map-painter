from pathlib import Path
import re
if not __debug__:raise RuntimeError('run without -O')
edits={}
def change(file,old,new):
 p=Path(file);s=edits.get(p,p.read_text());assert s.count(old)==1,old
 edits[p]=s.replace(old,new)
ui='history-villages.js'
anchor=' const files=shard.provenance||[];'
change(ui,anchor,anchor+"""
 const xls=shard.councilWorkbook2026,lines=xls?.rows?.[u.id];
 if(shard.office==='council'&&shard.year===2026&&shard.electionDate==='2026-11-28'&&
    ['plains','mountain'].includes(shard.ballot)&&shard.countyCode===u.countyCode&&
    xls?.url==='https://vote.cec.gov.tw/home/assets/all.zip'&&xls.file?.includes('/縣表3-2-'+u.countyCode+'(')&&
    /^[a-f0-9]{64}$/.test(xls.sha256)&&Array.isArray(lines)&&lines.length&&lines.every(n=>Number.isInteger(n)&&n>5)){
  const locator=u.county+' · 县表3-2 · 第'+Number(u.districtCode)+'选举区 · 第'+lines.join('、')+'行';
  return {url:xls.url,file:xls.file,sha256:xls.sha256,delivery:'verified_council_workbook',locator};
 }
""")
change(ui,"source=sourceFor(u)?el('a','原始票表'):null","source=sourceFor(u)?el('a',sourceInfo(u)?.locator&&sourceInfo(u).delivery==='verified_council_workbook'?'中选会原表（ZIP） · '+sourceInfo(u).locator:'原始票表'):null")
change(ui,"const url=sourceFor(r.unit);if(url){source.href=url;", """const url=sourceFor(r.unit);if(url){const proof=sourceInfo(r.unit);if(proof.delivery==='verified_council_workbook')source.textContent='中选会原表（ZIP） · '+proof.locator+' ↗';source.href=url;""")
a='async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision='
change(ui,a,a+" /^assets[/]village-elections[/]2026-council-(mountain|plains)[/]/.test(entry.file)?'?v=20261226-council-rows1':")
a=' function createHistoryLoader('
change('history-loader.js',a," versions['history-villages.js']+='-council-rows1';\n"+a)
old=re.search(r'history-loader.js\?v=[^"]+',Path('index.html').read_text()).group()
change('index.html',old,old+'-council-rows1')
for p,data in edits.items():p.write_text(data)
