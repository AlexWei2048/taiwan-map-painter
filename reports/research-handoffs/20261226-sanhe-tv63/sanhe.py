from pathlib import Path
import json,math,hashlib,re
if not __debug__:raise RuntimeError('Run without -O')
p=Path('reports/research-handoffs/20261222-majia-sanhe-map/sanhe-20230317-reference.geojson')
assert hashlib.sha256(p.read_bytes()).hexdigest()=='2e7c9d11463fe98c99dd64007617ae022248ba691af87f692972b53e7c0791a9'
f=json.loads(p.read_text())['features'][0]
ring=f['geometry']['coordinates'][0]
assert len(ring)==36 and ring[0]==ring[-1] and f['properties']['villageCode']=='100132800006'
x,y=zip(*ring)
lat=(min(y)+max(y))/2
lon=(min(x)+max(x))/2
c=math.cos(math.radians(lat))
scale=min(226/((max(x)-min(x))*c),148/(max(y)-min(y)))
path='M'+'L'.join(f'{123+(a-lon)*c*scale:.2f},{82-(b-lat)*scale:.2f}' for a,b in ring[:-1])+'Z'
ui=Path('history-villages.js')
s=ui.read_text()
start=s.index('function drawSanheReference(')
end=s.index('function drawMap(',start)
block=s[start:end]
def sub(old,new):
 global block
 assert block.count(old)==1,old
 block=block.replace(old,new)
sub(" if(state.town!=='10013280'||loaded.d.year!==2026||panel||",""" const dated=loaded.d.year===2024;
 if(state.town!=='10013280'||panel)return false;
 if(dated){
  if(!['president-regional','legislative-regional','legislative-party','legislative-plains','legislative-mountain'].includes(loaded.d.office+'-'+loaded.d.ballot))return false;
 }else if(loaded.d.year!==2026||""")
sub("dateFor(u)==='2026-11-28'","dateFor(u)===(dated?'2024-01-13':'2026-11-28')")
sub("if(!row)return false;","""if(!row)return false;
 if(dated&&(row.unit.id!=='10:013:01:280:0006'||row.unit.sourceCode!=='100132800006'||row.unit.verification!=='source_and_parent_reconciled'||loaded.features.has(row.unit.id)))return false;""")
sub('if(!regional&&!indigenous)','if(!dated&&!regional&&!indigenous)')
sub("winner.name+'（'+winner.party+'）领先：'","(winner.listBallot?winner.name:villageCandidateName(winner)+'（'+winner.party+'）')+'领先：'")
sub("const noteText='国土测绘中心 2026", """const noteText=dated?'国土测绘中心 2023-03-17 乡镇界线附图，仅取玛家乡飞地。与邻乡重叠，仅供定位，不代表当届法定界线。':'国土测绘中心 2026""")
sub("section.id='villageSanheReference'","section.id=dated?'villageSanhe2024Reference':'villageSanheReference'")
sub("el('h3','三和村飞地参考图')","el('h3',dated?'三和村飞地参考图 · '+officeLabel(loaded.d):'三和村飞地参考图')")
sub("svg('path',{d:'M","svg('path',{d:dated?'"+path+"':'M")
sub("cite.href='https://data.gov.tw/dataset/7438'","cite.href=dated?'https://data.gov.tw/dataset/7441':'https://data.gov.tw/dataset/7438'")
sub("'2026-'+loaded.d.office","(dated?'2024-'+loaded.d.ballot+'-':'2026-')+loaded.d.office")
s=s[:start]+block+s[end:]
s=s.replace(":d.year===2026?'玛家乡三和村飞地",":[2024,2026].includes(d.year)?'玛家乡三和村飞地")
assert s.count('const revision=')>=1
s=s.replace('async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision=',"""async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision=/^assets[/]village-elections[/]2024-legislative-(regional|plains|mountain)[/]/.test(entry.file)?'?v=20261226-tv63':""")
assert '20261226-tv63' in s
loader=Path('history-loader.js')
html=Path('index.html')
anchor=' function createHistoryLoader('
assert loader.read_text().count(anchor)==1
newhtml,n=re.subn(r'(history-loader.js\?v=[^"]+)',r'\1-sanhe2024-tv63-v1',html.read_text())
assert n==1
ui.write_text(s)
loader.write_text(loader.read_text().replace(anchor," versions['history-villages.js']+='-sanhe2024-tv63-v1';\n"+anchor))
html.write_text(newhtml)
