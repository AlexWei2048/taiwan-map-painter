import pymupdf as F,re,json,collections
doc=F.open('/tmp/round1300/taipei2001.pdf');p='/tmp/round1300/taipei2001-parse.json';d=json.load(open(p));rows=d['rows'];out={};bad=[]
def text(words,x0,x1,y0,y1):
 w=[(r,s)for r,s in words if x0<(r.x0+r.x1)/2<x1 and y0<(r.y0+r.y1)/2<y1]
 w.sort(key=lambda rs:((rs[0].y0+rs[0].y1)/2,rs[0].x0));lines=[]
 for r,s in w:
  cy=(r.y0+r.y1)/2
  if not lines or abs(cy-lines[-1][0])>5:lines.append([cy,[]])
  lines[-1][1].append((r.x0,s))
 return ''.join(''.join(s for x,s in sorted(l[1])) for l in lines)
for i in range(305,372):
 page=doc[i-1];M=page.rotation_matrix
 ws=[(F.Rect(w[:4])*M,w[4])for w in page.get_text('words')]
 chars=[(F.Rect(c['bbox'])*M,c['c']) for b in page.get_text('rawdict')['blocks'] if 'lines' in b for l in b['lines'] for sp in l['spans'] for c in sp['chars']]
 borders=[]
 for v in page.get_drawings():
  q=v['rect']*M
  if q.x0<=123<=q.x1 and q.width>20 and q.height<2:
   borders.append((q.y0+q.y1)/2)
 borders=sorted(set(round(q,3)for q in borders))
 sts=[(q,int(s))for q,s in ws if 109<(q.x0+q.x1)/2<137 and s.isdigit() and int(s) in range(1,1183)]
 for q,n in sorted(sts,key=lambda w:w[0].y0):
  if n!=len(out)+1:bad.append((i,n,len(out)+1,'unexpected'));continue
  cy=(q.y0+q.y1)/2;before=[y for y in borders if y<cy];after=[y for y in borders if y>cy];assert before and after,(i,n,cy)
  a,b=max(before),min(after);reg=text(chars,420.8,517.7,a,b);ind=text(chars,518.1,607.9,a,b)
  reg=reg.replace(' ','');ind=ind.replace(' ','')
  names=re.findall(r'[\u4e00-\u9fff]{2,4}里',reg)
  names=[v[:-2] if v.endswith('里全里') else v for v in names]
  # If printed no multiple or nonunique village, retain ambiguity.
  out[n]={'district':rows[str(n)]['district'],'page':i,'region':reg,'indigenous':ind,'names':names,'bounds':[a,b]}
print('rows',len(out),'sequence warnings',bad[:10]);print('regional issues',[(n,z['region'],z['names'])for n,z in out.items()if len(set(z['names']))!=1][:40]);print('indigenous classifications',collections.Counter('merged'if '入' in z['indigenous'] and '投' in z['indigenous'] else 'same'if '同左' in z['indigenous'] else 'explicit' if '里' in z['indigenous'] else 'unknown' for z in out.values()));print('unknown',[(n,z['region'],z['indigenous'])for n,z in out.items()if not ('投' in z['indigenous']and '入'in z['indigenous'] or '同左'in z['indigenous'] or '里'in z['indigenous'])][:40])
json.dump(out,open('/tmp/round1300/taipei2001-roster-exact.json','w'),ensure_ascii=False,separators=(',',':'))
