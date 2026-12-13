from notice import rows,amendments
import re
def cleaned(s):return re.sub(r'\s+','',s or '')
def parse_pdf(file):
 pdf={}
 for r in rows('notice.pdf'):
  col=r['columns']
  if col[6]:
   for v in re.split(r'[、,\n]+',col[6]):
    if not v.strip():continue
    pdf.setdefault(r['station'],[]).append(dict(page=r['page'],tableRow=r['row'],town=r['district'],ballotTag='平地/山地原住民',villageRaw=v,neighborRaw=col[7],file='notice.pdf'))
 revised={r['station']:r for r in amendments(file) if r['rawChangeType']=='變更後'}
 assert revised.keys()=={'0673','0674'}
 assert '大海里山地原住民議員票異動者' in cleaned(revised['0673']['specialScope'])
 assert '大海里山地原住民議員票改至0673投票所' in cleaned(revised['0674']['specialScope'])
 for s,v in [('0673','竹圍里'),('0674','大海里')]:
  x,=pdf[s]; assert x['villageRaw']==v
  r=revised[s]
  tag='平地/山地原住民' if s=='0673' else '平地原住民'
  pdf[s]=[dict(page=r['page'],tableRow=r['row'],town='大園區',ballotTag=tag,villageRaw=v,neighborRaw='全里',amendmentRaw=r['specialScope'],file=file)]
  if s=='0673':pdf[s].append({**pdf[s][0],'ballotTag':'山地原住民','villageRaw':'大海里','neighborRaw':'跨所更正；不拆票'})
 return pdf,[]
