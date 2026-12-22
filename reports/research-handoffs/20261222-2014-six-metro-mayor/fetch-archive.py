import urllib.request as U,urllib.parse as P,hashlib,pathlib,concurrent.futures as C,json
trees={'metro':('直轄市市長','923dc4de06e44a28d55bc134919c624062cfdd7f',{'elbase.csv':'00c08c0528df91c078de0f479916a1e6369f65ce','elcand.csv':'151eb296f59f9a89d73273b1d5de8eafbbd35844','elctks.csv':'0e5f948fa56efa4afe444edc54cee5cc4b5661f0','elprof.csv':'a45415238f6ef98bea06375208c303ddc555defe'}),'county':('縣市市長','e79b2c51617420e3b79feaeb5ef114e070042626',{'elbase.csv':'56c79ff45c04807b3ab643544c72351af5619c96','elcand.csv':'7831a6a3fce95f0bf532c5f10739bb13bf518ef9','elctks.csv':'75b70b829942846b8a66c9921b1389cd83ce8f50','elprof.csv':'d209c7591ef057dfb87dd3a0d71b4530eb064c7e'})}
def get(x):
 k,f,sha=x;n,t,_=trees[k];u='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+P.quote('2014-103年地方公職人員選舉')+'/'+P.quote(n)+'/'+f;p=pathlib.Path(k+'-'+f)
 try:
  b=U.urlopen(u,timeout=30).read();assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==sha;p.write_bytes(b);return k,f,u,t,sha,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return k,f,u,t,sha,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,[(k,f,h) for k,(_,_,a) in trees.items() for f,h in a.items()]))
pathlib.Path('archive-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(k,f,n) for k,f,u,t,s,h,n in r]);print([x for x in r if not x[-1]])
