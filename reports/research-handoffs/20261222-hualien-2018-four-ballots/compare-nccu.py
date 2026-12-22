import json,hashlib,collections as C
from html.parser import HTMLParser
from pathlib import Path
class H(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=[];self.cell='';self.on=False
 def handle_starttag(self,t,a):
  if t=='tr':self.row=[]
  if t in ('td','th'):self.cell='';self.on=True
 def handle_data(self,d):
  if self.on:self.cell+=d
 def handle_endtag(self,t):
  if t in ('td','th') and self.on:self.row.append(self.cell.strip());self.on=False
  if t=='tr' and self.row:self.rows.append(self.row)
results={}
for k,f,prefix,name,n,url in [('council-regional','nccu-council-lin.html','花蓮縣第一選區花蓮市','林宗昆','2','https://vote.nccu.edu.tw/cec/vote32.asp?pass1=O%3A89%40I%3E%3A9%3D898%3A9%3D898888'),('township-regional','nccu-township-wei.html','花蓮縣花蓮市','魏嘉賢','1','https://vote.nccu.edu.tw/cec/vote32.asp?pass1=P%3A89%40I%3E%3A9%3D88899%3D89')]:
 p=Path(f);h=H();h.feed(p.read_bytes().decode('utf8',errors='strict'));src={x[0].removeprefix(prefix):int(x[3]) for x in h.rows if len(x)==5 and x[0].startswith(prefix) and x[1]==name and int(x[2])==int(n)}
 want={u['nameOfficial']:u['votes'][n] for u in json.load(open('out-10015/'+k+'.json'))['rows'] if u['townCode']=='10015010'}
 print(k,len(src),len(want),set(src)-set(want),set(want)-set(src),sum(src.values()),sum(want.values()),[(x,v,want.get(x)) for x,v in src.items() if want.get(x)!=v])
 assert src==want
 results[k]=dict(url=url,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),candidate=name,ballotNumber=n,scope='花蓮市',exactVillageRows=len(src),votes=sum(src.values()))
Path('nccu-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
