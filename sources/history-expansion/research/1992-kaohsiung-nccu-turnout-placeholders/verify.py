from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, urlencode, parse_qs
from collections import defaultdict
import hashlib, json, sys

class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.r, self.links, self.s, self.href = [], [], {}, None, None
    def cell(self):
        if self.s is not None:
            self.r.append(self.s.strip())
            self.s = None
    def row(self):
        self.cell()
        if self.r:
            self.rows.append(self.r)
        self.r = []
    def handle_starttag(self, tag, attrs):
        if tag == 'tr': self.row()
        if tag == 'td': self.cell(); self.s = ''
        if tag == 'a': self.href = dict(attrs).get('href')
    def handle_endtag(self, tag):
        if tag == 'td': self.cell()
        if tag in ('tr', 'table'): self.row()
        if tag == 'a': self.href = None
    def handle_data(self, value):
        if self.s is not None: self.s += value
        if self.href and value.strip(): self.links[value.strip()] = self.href

def parse(b):
    t = Table()
    t.feed(b.decode('utf-8'))
    t.row()
    return t

def checksum(b): return hashlib.sha256(b).hexdigest()

def url(href):
    p = urlparse(href)
    return 'https://vote.nccu.edu.tw/cec/' + p.path + '?' + urlencode(parse_qs(p.query), doseq=True)

d = Path(sys.argv[1])
def raw(f):return (d/f).read_bytes()
def read(f):return json.loads(raw(f))

source92 = 'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J9AA%3AI8888888888'
source95 = 'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J9AA%3DI8888888888'
index = parse(raw('rstats.html'))
profiles = read('history-legislative-turnout-1992.json')['ballots']['regional']['district']['高雄市']
audit = read('legislative-1992-1995.json')['issues']
tasks = defaultdict(dict)
for t in read('backfill-task-library.json')['records']:
    if t['year']==1992 and t['office']=='legislative' and t['county']=='高雄市' and t['field'] in ('ballots_cast','invalid_votes'):
        tasks[t['district']][t['field']]=t['taskId']
eligible = {a['district'] for a in audit if a['year']==1992 and a['county']=='高雄市' and a['fields']=='ballots_cast;invalid_votes'}
wardnum=0
groups=[]
for i, digit in enumerate(('一','二'),1):
    label=f'高雄市第{digit}選區'
    city_raw = raw(f'stats{i-1}.html')
    city = parse(city_raw)
    wardset=[]
    for row in [r for r in city.rows if len(r)==6 and r[0].startswith(label)]:
        name, electorate, printed_cast, valid, invalid, rate = row
        ward = name.removeprefix(label)
        key=ward.translate(str.maketrans('鹽區營興鎮','盐区营兴镇'))
        assert key in eligible and set(tasks[key])=={'ballots_cast','invalid_votes'}, (key,tasks[key])
        assert invalid=='--' and printed_cast==valid
        b=raw(f'ward{wardnum}.html'); wardnum+=1
        villages = [r for r in parse(b).rows if len(r)==6 and r[0].startswith(name)]
        assert villages and len(set(r[0] for r in villages))==len(villages)
        assert all((r[1],r[2],r[4],r[5])==('--','--','--','--') for r in villages)
        total=sum(int(r[3]) for r in villages)
        assert total==int(valid)
        wardset.append({'parent':label,'historicalWard':ward,'auditWard':key,'taskIds':dict(tasks[key]),'registered':int(electorate),'sourcePrintedCast':int(printed_cast),'sourcePrintedInvalid':invalid,'sourcePrintedRate':rate,'valid':total,'villageCount':len(villages),'villageSource':url(city.links[name]),'villageSourceSha256':checksum(b),'suggestedCast':None,'suggestedInvalid':None})
    p = profiles[str(i)]
    assert sum(w['registered'] for w in wardset)==p[0] and sum(w['valid'] for w in wardset)==p[2]
    assert p[1]-p[2]==p[3]>0
    groups.append({'constituency':label,'source':url(index.links[label]),'sourceSha256':checksum(city_raw),'storedProfile':p,'unallocatedInvalidVotes':p[3],'wards':wardset})
assert wardnum==len(eligible)==11
assert sum(w['villageCount'] for g in groups for w in g['wards'])==466

raw95=raw('stats95.html')
stored95=read('history-legislative-turnout-1995.json')['ballots']['regional']['district']
matrix=read('data-completeness.matrix.json')['offices']['legislative']['rows']
labels={'臺北市':('台北市','台北市'),'高雄市':('高雄市','原高雄市')}
duplicate=[]
for row in parse(raw95).rows:
    if len(row)!=15 or row[0][:3] not in labels:continue
    county, auditcounty=labels[row[0][:3]]
    no=str('一二'.index(row[0][4])+1)
    p = list(map(int,[row[2],row[9],row[10],row[11]]))
    assert p==stored95[county][no] and p[1]==p[2]+p[3]
    year, = [y for c in matrix if c['county']==auditcounty for y in c['years'] if y['year']==1995]
    metric, = [m for m in year['metrics'] if m['key']=='profile']
    assert year['status']=='core' and metric['complete']==metric['total']==2
    duplicate.append({'historicConstituency':row[0],'existingProfile':p,'sourcePopulationNotElectorate':int(row[1]),'existingMatrixState':year['status'],'change':'none'})
assert len(duplicate)==4
kin = {k:{'source':url(index.links[n]),'responseSha256':checksum(raw(f)),'hasTownRows':False} for k,n,f in [('kinmen','金門縣','stats25.html'),('lienchiang','連江縣','stats26.html')]}
for f in ('stats25.html','stats26.html'):
    assert '無您選擇資料' in raw(f).decode()
print(json.dumps({'scope':'research-only','baseMain':sys.argv[2],'date1992':'1992-12-19','office':'legislative','nature':'regular','electorate':'regional','primarySource1992':source92,'kaohsiung1992':groups,'kinmenAndLienchiang1992':kin,'crossCheck1995':{'date':'1995-12-02','source':source95,'sourceSha256':checksum(raw95),'contests':duplicate},'candidateRowsAdded':0,'coreFieldsAdded':0},ensure_ascii=False,indent=2))
