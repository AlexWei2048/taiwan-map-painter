"""Replay the matched 1998 records without changing old evidence or proposing new votes."""
import collections, hashlib, json, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
root,raw,live,base=sys.argv[1:]
root,raw,live=map(Path,(root,raw,live))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_bytes())
sources=read(here/'sources.json')
z=raw/'cec.zip'
assert z.stat().st_size==110316470
archivehash=sha(z)
assert archivehash=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
refresh={'n98':'c44576229d93e583a7567e4158a38d32db395175c62f6c657815ae1288850459',
         'cycc5':'cd8f194f6ea589de2b7b1a6d4829923dee80cb63b12d0ff1ea6f0433bab3422e'}
changed={n:dict(oldSha256=sources['files'][n]['sha256'],observedSha256=v) for n,v in refresh.items()}
assert all(a['oldSha256']!=a['observedSha256'] for a in changed.values())
with tempfile.TemporaryDirectory() as temp:
    tmp=Path(temp); inputs=tmp/'inputs'; inputs.mkdir()
    for n in ('evidence.json','verify.py'):shutil.copyfile(here/n,tmp/n)
    with zipfile.ZipFile(z) as archive:
        for name, meta in sources['files'].items():
            dest=inputs/name
            if 'archiveMember' in meta:dest.write_bytes(archive.read(meta['archiveMember']))
            else:shutil.copyfile(raw/name,dest)
            if name in refresh:meta['sha256']=refresh[name]
            assert sha(dest)==meta['sha256'],name
    (tmp/'sources.json').write_text(json.dumps(sources,ensure_ascii=False))
    ran=subprocess.check_output([sys.executable,str(tmp/'verify.py'),str(root.resolve()),str(inputs)]).decode()
    assert ran.startswith('PASS: 38 candidate keys')
pub=raw/'gender.pdf'
assert sha(pub)=='2d5aa67d5893dd7ec816a1f234b8b688546caea0b14f67c951186ef6f59baf99'
t=subprocess.check_output(['pdftotext','-layout','-f','6','-l','6',str(pub),'-']).decode()
[match]=re.findall(r'^嘉義市\s+([\d.%\s]+)$',t,re.M)
a=match.split()
assert a==['38','32','6','84.21%','15.79%','23','21','2']
ev=read(here/'evidence.json')
counts=collections.Counter((x['gender'],x['elected']) for x in ev['candidates'])
assert (len(ev['candidates']),sum(c for (g,e),c in counts.items() if g=='男'),sum(c for (g,e),c in counts.items() if g=='女'),
        sum(c for (g,e),c in counts.items() if e),counts['男',True],counts['女',True])==(38,32,6,23,21,2)
prod=root/'assets/history-local-1998.json'
assert prod.read_bytes()==live.read_bytes()
print(json.dumps(dict(main=base,formalAsset='assets/history-local-1998.json',matchingMainAndLiveSha256=sha(prod),
 archive=dict(url='https://data.gov.tw/dataset/13119',sha256=archivehash,members={k:v for k,v in sources['files'].items() if 'archiveMember' in v}),
 refreshedHTMLBytes=changed,priorCompare='verify.py independently replayed all retained observations, with only two explicit observed HTML digests in a temporary copy; evidence.json unchanged',
 matches=dict(candidateKeys=38,statisticsCells=20,districtToTown=2),
 cityGenderReport={'url':'https://web.cec.gov.tw/api/file/b1668db6-42b5-4733-ba35-b515a1495c72.pdf','physicalPage':6,'sha256':sha(pub),
                   'candidates':{'total':38,'male':32,'female':6},'elected':{'total':23,'male':21,'female':2},'interpretation':'actual elected totals, not quota declaration'},
 outstanding=['妇保法定席次仍等当届公告，不能用2名实际当选妇女代替。','区—乡镇一致并非当届逐里法定边界。','中选会乡镇票末栏标记不能作当选；异常人口/候选人数不导入。'],
 productionPatch=None),ensure_ascii=False,sort_keys=True,indent=2))
