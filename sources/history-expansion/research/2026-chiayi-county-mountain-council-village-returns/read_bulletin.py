"""Read only the printed Indigenous voter scope columns, not venue names/addresses."""
from pathlib import Path
from collections import defaultdict
from bisect import bisect_right
import json,re,sys
import fitz

def read(pdf):
 page=fitz.open(pdf)[1]
 spans=[(float(s["origin"][0]),float(s["origin"][1]),s["text"].strip()) for b in page.get_text("dict")["blocks"] for l in b.get("lines",[]) for s in l["spans"] if s["text"].strip()]
 out={}
 rules=[(i[1],i[2]) for d in page.get_drawings() for i in d['items'] if i[0]=='l' and abs(i[1].y-i[2].y)<0.005]
 for col,off in enumerate((0,470.77,941.59),1):
  x0=127+off
  yy=sorted({round(a.y,2) for a,b in rules if min(a.x,b.x)<x0<max(a.x,b.x)})
  vx=472+off
  village_rules=sorted({round(a.y,2) for a,b in rules if min(a.x,b.x)<vx<max(a.x,b.x)})
  anchors=[(y,t) for x,y,t in spans if 104+off < x < 148+off and 185<y<2119 and re.fullmatch(r'0[0-5]\d{2}',t)]
  by=defaultdict(list)
  for x,y,t in spans:
   if 460.40+off <= x < 549+off and 185<y<2119:
    ix=bisect_right(yy,y)
    by[ix].append((x,y,t))
  for y,s in anchors:
   ix=bisect_right(yy,y)
   if not(0<ix<len(yy)): print("anchor outside", col,s,y,ix,file=sys.stderr);continue
   assert s not in out,(s,col)
   tags=[]
   h=sorted(by[ix],key=lambda q:(q[1],q[0]))
   groups=[]
   for x,v,t in h:
    if groups and abs(v-groups[-1][0])<0.35: groups[-1][1].append((x,t))
    else:groups.append((v,[(x,t)]))
   def explicit_name(txt):
    m=re.fullmatch(r'([^0-9,\-()（）]+[里村])([0-9,\-]+)?',txt)
    return (m[1],m[2] or '') if m else (None,'')
   names=[]
   for x,v,t in h:
    if 460.4+off<=x<485.6+off:
     a,b=explicit_name(t)
     if a:names.append((v,a,b))
   for py,seg in groups:
    seg.sort()
    a,b,c=([''.join(t for x,t in seg if lo+off<=x<hi+off) for lo,hi in ((460.4,485.6),(485.6,515.1),(515.1,549))])
    if '山地原住民' in c or '平地原住民' in c:
     name,wrapped=explicit_name(a)
     if not name:
      candidates=[n for yy_a,n,_ in names if bisect_right(village_rules,yy_a)==bisect_right(village_rules,py)]
      if len(set(candidates))==1:name=candidates[0]
     if name:
      a=name
      if wrapped and not b:b=wrapped
    if c or a or b:tags.append({'villageRaw':a,'neighborRaw':b,'electorateRaw':c,'baseline':round(py,3)})
   out[s]={'page':2,'tableColumn':col,'stationY':round(y,3),'tableRowTop':yy[ix-1],'tableRowBottom':yy[ix],'rows':tags}
 return out

if __name__=='__main__':
 out=read(sys.argv[1]);assert len(out)==540 and set(out)=={f'{i:04d}' for i in range(1,541)},(len(out),sorted(set(f'{i:04d}' for i in range(1,541))-set(out)))
 Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
 print('PASS:',len(out),'unique original station rows.')
