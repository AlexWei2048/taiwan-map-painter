"""Extract only the explicitly printed village and neighbor columns on physical page 2."""
import fitz, json, re, sys, unicodedata
from pathlib import Path
pdf=fitz.open(sys.argv[1])
page=pdf[1]
spans=[(*s['origin'],s['text'].strip()) for b in page.get_text('dict')['blocks'] for l in b.get('lines',[]) for s in l['spans']]
rows={}
for i,off in enumerate([0,472.3,944.6],1):
 edges=sorted({r.y0 for z in page.get_drawings() if (r:=z['rect']).height<0.1 and abs(r.x0-off-420.37)<1.5 and 70<r.width<90})
 for x,y,t in spans:
  if not 26<=x-off<=32 or not re.fullmatch('[0-9]{4}',t) or not 1<=int(t)<=492: continue
  top=max(e for e in edges if e<y); bottom=min(e for e in edges if e>y)
  vk=''.join(s for xx,yy,s in sorted(spans) if 380<xx-off<420 and abs(y-yy)<1.25)
  nl=sorted((yy,xx,s) for xx,yy,s in spans if 420<xx-off<500.3 and top<yy<bottom)
  lines=[]
  for yy,xx,s in nl:
   if not lines or yy-lines[-1][0]>1.25:lines.append((yy,[]))
   lines[-1][1].append((xx,s))
  raw=vk+' '.join(''.join(s for _,s in sorted(l)) for _,l in lines)
  assert t not in rows,(t,y)
  rows[t]={'page':2,'panel':i,'baseline':round(y,2),'printedRaw':raw}
d=json.loads(Path('raw/scope/01.json').read_text())
expect={x['tboxNo']:(v['liName'],x['neighbor']) for d in d['depts'] for v in d['lis'] for x in v['tboxs']}
assert len(rows)==492 and rows.keys()==expect.keys()
def n(s):return unicodedata.normalize('NFKC',s).translate(str.maketrans('鷄里、～','雞里,-')).replace(' ','')
for k,r in sorted(rows.items()):
 v,b=expect[k]; raw=n(r['printedRaw']); vv=n(v); bb=n(b)
 if not raw.startswith(vv):
  raise AssertionError((k,v,b,r))
 rest=raw[len(vv):]; r.update(village=v,onlineNeighborRaw=b,printedNeighborNormalized=rest)
 ok=rest.removesuffix('鄰')==bb or (rest in ('全村','全里') and bb in (vv,'全村','全里'))
 r['neighborComparison']='same' if ok else 'bulletin_has_more_specific_scope'
 if not ok: print('preserve printed neighborhood scope',k,v,b,rest)
Path('notice-page-index.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
