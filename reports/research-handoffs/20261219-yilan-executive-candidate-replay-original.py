import csv,gzip,hashlib,json,re,tarfile
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows=[]
        self.cur=None
        self.cell=None
        self.tag=None
    def handle_starttag(self,tag,attrs):
        if tag=='tr': self.cur=[]
        if tag in ('td','th') and self.cur is not None: self.cell=[]; self.tag=tag
    def handle_data(self,data):
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self,tag):
        if tag==self.tag and self.cell is not None:
            self.cur.append((tag,' '.join(''.join(self.cell).split())))
            self.cell=None
            self.tag=None
        if tag=='tr' and self.cur is not None:
            self.rows.append(self.cur); self.cur=None

def load(office):
    folder=Path('cecreplay-'+office)
    manifest=json.loads((folder/'manifest.json').read_bytes())
    raw={}
    for p in sorted(folder.glob('cec-source-*.tar.gz')):
        with tarfile.open(p) as t:
            for m in t.getmembers():
                if not m.isfile(): continue
                k=m.name.removeprefix('./')
                assert k in manifest and k not in raw,k
                raw[k]=t.extractfile(m).read()
                assert hashlib.sha256(raw[k]).hexdigest()==manifest[k]['sha256'],k
    assert len(manifest)==len(raw)==460
    return manifest,raw

def parse(original):
    parser=Table()
    parser.feed(original.decode('utf-8'))
    out={}
    found=0
    for row in parser.rows:
        cells=[x[1] for x in row]
        if cells==['註記','號次','姓名','性別','得票數','得票率%','推薦之政黨']:
            found+=1
            continue
        if len(cells)==7 and all(tag=='td' for tag,_ in row) and cells[1].isdigit():
            _,number,name,sex,count,pct,party=cells
            assert re.fullmatch(r'\d+(?:,\d{3})*',count) and number not in out,row
            out[number]=(name,sex,party,int(count.replace(',','')))
    assert found==1 and out
    return out

result={}
for office in ('mayor','township'):
    manifest,raw=load(office)
    by_url=defaultdict(dict)
    with gzip.open('yilan-'+office+'.csv.gz','rt',encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            key='/'.join(urlsplit(row['source_url']).path.split('/')[-2:])
            no=row['candidate_number']
            assert manifest[key]['url']==row['source_url'] and no not in by_url[key]
            by_url[key][no]=(row['candidate_name_raw'],row['sex_raw'],row['recommendation_raw'],int(row['votes']))
    assert len(by_url)==436
    for k, expected in by_url.items():
        assert parse(raw[k])==expected,k
    official_subtotals=[k for k in raw if k not in by_url and k.endswith('.html')]
    assert len(official_subtotals)==12
    for k in official_subtotals:
        prefix=k[:-9]
        target=parse(raw[k])
        cols=defaultdict(int)
        for kk in by_url:
            if kk.startswith(prefix):
                for n,v in parse(raw[kk]).items(): cols[n]+=v[3]
        assert dict(cols)=={n:v[3] for n,v in target.items()},k
    result[office]={"checked_original_files":len(raw),"checked_original_precincts":len(by_url),"checked_original_subtotals":len(official_subtotals),"checked_candidate_cells":sum(map(len,by_url.values()))}
print(json.dumps(result,ensure_ascii=False,indent=2))
