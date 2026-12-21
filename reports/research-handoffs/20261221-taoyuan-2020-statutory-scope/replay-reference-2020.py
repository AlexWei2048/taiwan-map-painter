import collections, csv, hashlib, json, pathlib, re, subprocess, sys
def pin(file,sha):
 data=pathlib.Path(file).read_bytes()
 if sha: assert hashlib.sha256(data).hexdigest()==sha, (file,hashlib.sha256(data).hexdigest())
 return data
if len(sys.argv) != 4:
 raise SystemExit('usage: replay-reference-2020.py CEC.pdf 68000.json output.csv')
source, geometry, outfile = sys.argv[1:]
pin(source,'64ca7a6aeef4887d23385009a45285dbaa7a9f24b8b1b9a6442c07a95a0c888f')
geo=pin(geometry,'5f56c0488de5b4d1a3bf1dd44771fef7a7b1cc22621653628acb3e3a56abca9d')
print('reference fingerprint',hashlib.sha256(geo).hexdigest())
rows=json.loads(geo)
section=subprocess.check_output(['pdftotext','-layout',source,'-'],text=True,encoding='utf-8').split('桃園市                             計6人',1)[1].split('臺中市',1)[0]
blocks={int(k):v for k,v in re.findall(r'第\s*([1-6])\s*選舉區：\s*1\s+(.*?)(?=\s*第\s*[1-6]\s*選舉區：|$)',section,re.S)}
assert set(blocks)==set(range(1,7))
codes={k:'68000'+str(i*10).zfill(3) for i,k in enumerate(['桃園','中壢','大溪','楊梅','蘆竹','大園','龜山','八德','龍潭','平鎮','新屋','觀音','復興'],1)}
output=[]
assert len(set(x['id'] for x in rows))==len(rows)==504
assert all(x['d'].startswith('M') and x['d'].endswith('Z') and x['box'][0]<x['box'][2] and x['box'][1]<x['box'][3] for x in rows)
for n,b in blocks.items():
 a,sep,tail=re.sub(r'\s+','',b).partition('－')
 whole=re.findall(r'([\u3400-\u9fff]{2,4})區[、。]',a)
 for town in whole:
  group=[x for x in rows if x['townId']==codes[town]]
  assert group,town
  output.extend((n,town+'區',x['nameOfficial'],'whole_town_in_announcement',x['id']) for x in group)
 if not sep: continue
 parent=a[-3:-1]
 names=tail.split('等')[0].strip('。').split('、')
 for village in names:
  x=[x for x in rows if x['townId']==codes[parent] and x['nameOfficial']==village]
  assert len(x)==1,(n,parent,village,len(x),[y['nameOfficial'] for y in rows if y['townId']==codes[parent] and village[:1] in y['nameOfficial']])
  output.append((n,parent+'區',village,'village_in_announcement',x[0]['id']))
seen=collections.Counter(x[-1] for x in output)
dupes=[x for x in output if seen[x[-1]]>1]
unassigned=[(x['id'],x['town'],x['nameOfficial']) for x in rows if x['id'] not in seen]
print('by district',sorted(collections.Counter(x[0] for x in output).items()),'duplicates',dupes,'unassigned',unassigned)
assert not dupes and not unassigned
assert collections.Counter(x[0] for x in output)=={1:84,2:106,3:73,4:66,5:77,6:98}
with open(outfile,'w',encoding='utf8',newline='') as o:
 w=csv.writer(o,lineterminator='\n');w.writerow(['district','municipality_official','village_official','assignment_basis','geometry_reference_id']);w.writerows(sorted(output))
