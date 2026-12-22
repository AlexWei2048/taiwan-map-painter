import os
import json,hashlib,pathlib,re,subprocess
root=pathlib.Path(os.environ['ISLAND_ROOT'])
p=pathlib.Path('nccu-county-proof.json');d=json.load(open(p));h=hashlib.sha256(pathlib.Path('H2014005.PDF').read_bytes()).hexdigest();assert h=='60cb69a65aaca9fa296817dbbf87a40b2a2b6a5653cb511d259a6ed5508f457a'
names={'10002':'宜蘭縣','10004':'新竹縣','10005':'苗栗縣','10007':'彰化縣','10008':'南投縣','10009':'雲林縣','10010':'嘉義縣','10013':'屏東縣','10014':'臺東縣','10015':'花蓮縣','10016':'澎湖縣','09020':'金門縣','09007':'連江縣'}
txt=subprocess.check_output(['pdftotext','-layout','H2014005.PDF','-']).decode().splitlines()
for c,n in names.items():
 row=next(x for x in txt if x.strip().startswith(n));v=[int(t.replace(',','')) for t in row.split()[1:] if re.fullmatch(r'\d[\d,]*',t)]
 assert v==list(d['countyProof'][c]['printed'].values()),(c,v,d['countyProof'][c])
d['directPdfSHA256']=h;d['indexedRead']='直接复取原PDF（1页），指纹固定并用文本层逐县确认原印得票字段；政大原表注明CEC来源，不宣称统计独立。嘉义无党籍原印28.98%、屏东无党籍原印98.90%与票数算术不一致，保留原印异值，不导入错误比例；未印党别空项不补零。';d['directPdfVerifiedFields']=sum(x['matched'] for x in d['countyProof'].values());p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
m=root/'assets/village-elections/manifest.json';a=json.load(open(m));dataset=next(x for x in a['datasets'] if x['id']=='2014-township-regional')
def patch(x):
 if x.get('url')==d['source']:x.update(sha256=h,delivery='official_pdf_county_party_corroboration',note=d['indexedRead'])
for f in dataset['sourceFiles']:patch(f)
m.write_text(json.dumps(a,ensure_ascii=False,separators=(',',':'))+'\n')
for ent in dataset['counties']:
 q=root/ent['file'];x=json.load(open(q));[patch(f) for f in x['provenance']];q.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
print('verified original PDF named county party and valid totals',d['directPdfVerifiedFields'])
