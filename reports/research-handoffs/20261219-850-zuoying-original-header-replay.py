"""Check page heading transcription of four official Kaohsiung scans (no addresses)."""
from pathlib import Path
import hashlib, json, re, subprocess
from collections import Counter

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def parse(p):return json.loads(p.read_bytes())
P={
'chongsheng.pdf': ('4f1b1472601611a6b5de02b456ca21fc0bb689c8bc38af3a02e4380fc6c475d8',
 [('聖南里',n,'崇聖里',m) for n,m in [(2,1),(3,2),(4,3),(4,3),(5,4),(9,5),(10,6)]]+
 [('聖西里',n,'崇聖里',m) for n,m in [(1,7),(1,7),(3,8),(6,9),(7,10),(10,11)]]),
'shenghou.pdf': ('b9f9defb20dc9779802dfb9ce5445e84f4609092d554495dd0613961548740a3',[('聖后里',6,'聖后里',3),('聖后里',13,'聖后里',3)]),
'weinan.pdf': ('9df3a1f758cbd665dadea6298e94e6cdc82259b0563aa394ab164aaf850198fb',[('尾南里',9,'尾南里',13)]),
'zhongbei.pdf': ('256220c1bf70b746f1d73b6b1acb98a1e2ef83967f0e5ca3c5f354a384bc0e2c',
 [('中北里',n,'中北里',m) for n,m in [(3,1),(3,1),(6,2),(6,2),(7,3),(10,4),(10,4),(11,5),(12,6),(13,7)]]+
 [('中南里',n,'中北里',m) for n,m in [(10,8),(9,9),(2,10),(3,11),(1,12),(6,13),(6,13),(8,14),(8,14)]])
}
spec=parse(Path('expected.json'))
measured={}
for name,(digest,rows) in P.items():
 p=Path(name); assert sha(p)==digest
 n=int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',name],text=True),re.M)[1])
 assert n==len(rows)==spec[name]['physicalPages']
 for page,row in enumerate(rows,1):
  orig=[r for r in spec[name]['records'] if r[0]<=page<=r[1]]
  assert len(orig)==1 and tuple(orig[0][2:])==row
  measured.setdefault(row,[]).append([name,page])
key=lambda r:(r['oldVillage'],r['oldNeighborhood'],r['newVillage'],r['newNeighborhood'])
already={key(r) for r in parse(Path('gaotie.json'))+parse(Path('xinchao.json'))['relations']}
assert set(measured).isdisjoint(already)
assert len(measured)==28 and sum(map(len,measured.values()))==35
assert Counter(r[2:] for r in measured)[('聖后里',3)]==2
print(json.dumps({'formalBase':'7e785557ecb933d2a3fab4345b6454147bebbaf8','researchPR':850,'fixedHead':'06d183f7d691e69ca3aa4d7c1f73b130fe1df259','originalsVerified':4,'physicalHeadingPages':35,'distinctPartialRelations':28,'previouslyPublishedOverlapWithinZuoying':0,'geometryCertified':False,'legalPrecinctMapping':False,'allowVoteAllocation':False,'relations':[{'sourceVillage':k[0],'sourceNeighborhood':k[1],'targetVillage':k[2],'targetNeighborhood':k[3],'pages':p} for k,p in sorted(measured.items())]},ensure_ascii=False,indent=2))
