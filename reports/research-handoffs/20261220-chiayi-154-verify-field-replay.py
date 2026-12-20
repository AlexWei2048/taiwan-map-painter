from pathlib import Path
import hashlib,json,re
f=Path('assets/history-local-2014.json')
content=f.read_text()
before=json.loads(content)
gov=Path('2014-official.pdf').read_bytes()
assert hashlib.sha256(gov).hexdigest()=='0cc91b59c22fcadf8f937327cf7fdd1b88d8e5d28169cfe4fffe329b8d8215a5'
extract=Path('gazette.txt').read_text().split('\f')[13]
expected={i:(district,int(seats),int(women)) for i,district,seats,women in [(int(x[0]),x[1],x[2],x[3]) for x in re.findall(r'第 ([12]) 選舉區\s+(東區|西區)\s+(11|13)\s+(2|3)\s+6,23[78],000',extract)]}
assert expected=={1:('東區',11,2),2:('西區',13,3)}
observed=0
for c in before['contests']:
 if c['county_name_official']!='嘉義市' or c['election_id']!='2014-council': continue
 d=c['district_number'];scope,seats,q=expected[d]
 assert c['seats']==seats and c['reserved_seats'] is None and c['scope_names']==[{'東區':'东区','西區':'西区'}[scope]]
 label=f'"contest_id":{json.dumps(c["contest_id"],ensure_ascii=False)}'
 start=content.index(label)
 target=content.index('"reserved_seats":null',start)
 assert content.find('}',start)>target
 content=content[:target]+f'"reserved_seats":{q}'+content[target+len('"reserved_seats":null'):]
 c['reserved_seats']=q;observed+=1
assert observed==2 and json.loads(content)==before
f.write_text(content)
assert f.read_bytes().count(b'\n')==Path('assets/history-local-2014.json.live').read_bytes().count(b'\n')
print("Two reserved_seats fields only; original electors, votes and candidates unchanged.")
