import xlrd,gzip,json,hashlib,re,collections
raw=gzip.decompress(open('original.xls.gz','rb').read())
assert hashlib.sha256(raw).hexdigest()=='66c64f1f3f23817866563ca5498c9b271ece84710772276807a82ba5f0fad42f'
wb=xlrd.open_workbook(file_contents=raw)
for b in ['plains','mountain']:
 a=json.load(open('stations-'+b+'.json'))['stations'];n=0;errs=[]
 for z in a:
  l=z['sourceLocator'];s=wb.sheet_by_name(l['sheet']);row=s.row_values(l['row']-1);c=len(z['votes']);num=lambda i:int(float(row[i]))
  try:
   assert str(num(2)).zfill(4)==z['station']
   for v in z['votes']:assert num(2+v[1])==v[2]
   assert {'valid_votes':num(c+3),'invalid_votes':num(c+4),'ballots_cast':num(c+5),'registered_voters':num(c+9)}==z['statistics']
   labels=[str(row[1]).strip()]+[str(s.cell_value(i-1,1)).strip() for i in l.get('continuationRows',[])];labels=[x for x in labels if x]
   assert labels==z['originalLabels'],(labels,z['originalLabels'])
   n+=1
  except (AssertionError,ValueError) as e:errs.append((z['station'],l,str(e),row))
 print(b,n,len(errs),errs[:4]);assert not errs
