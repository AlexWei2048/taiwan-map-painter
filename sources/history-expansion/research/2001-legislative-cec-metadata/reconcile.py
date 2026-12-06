"""From repository root: python path/reconcile.py official-votedata.zip [--write]."""
import collections
import csv
import hashlib
import io
import json
import pathlib
import re
import subprocess
import sys
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
zip_path = pathlib.Path(sys.argv[1])
with zip_path.open("rb") as f:
    assert hashlib.file_digest(f, "sha256").hexdigest() == "84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a"
ZIP = zipfile.ZipFile(zip_path)
REG = "votedata/votedata/voteData/5屆立委/區域/"
ASSET = json.loads(pathlib.Path("assets/history-legislative-2001.json").read_text())

def rows(file, folder=REG):
    payload = ZIP.read(folder + file + ".csv")
    f = io.StringIO(payload.decode("utf-8-sig"))
    return ((i, list(map(str.strip, r))) for i, r in enumerate(csv.reader(f), 1))

def csvfile(name, header, records):
    s = io.StringIO()
    writer = csv.writer(s, lineterminator="\n")
    writer.writerow(header.split())
    writer.writerows(records)
    p = HERE / name
    if "--write" in sys.argv:
        p.write_text(s.getvalue())
    else:
        assert p.read_text() == s.getvalue(), name

def simpl(strings):
    return subprocess.check_output(
        ["node", "-e", "const c=require('./assets/opencc.js').Converter({from:'t',to:'cn'});const d=JSON.parse(require('node:fs').readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(Object.fromEntries(d.map(s=>[s,c(s)]))));"],
        input=json.dumps(sorted(strings),ensure_ascii=False), text=True)

cand = list(rows("elcand"))
assert len(cand) == 434
base = {tuple(r[:3]):r[5] for _, r in rows("elbase") if r[3:5] == ["000","0000"]}
party = {r[0]:r[1] for _, r in rows("elpaty")}
smap = json.loads(simpl(set(base.values())|set(party.values())|{r[6] for _,r in cand}))
def norm(s): return re.sub(r"[\s．‧・]", "", smap.get(s,s)).replace("臺","台").replace("ㄧ","一")
def party_norm(s):
    out = norm(s).replace("及未经政党推荐","")
    return "无党籍" if out == "无" else out
contest = {r["contest_id"]: r for r in ASSET["contests"] if r["electorate"]=="regional"}
cands = {}
for r in ASSET["candidacies"]:
    if r["contest_id"] not in contest: continue
    k=(r["contest_id"],int(r["ballot_number"]))
    assert k not in cands
    cands[k]=r
geo = collections.defaultdict(list)
for k,r in contest.items(): geo[r["county_name"]].append(k)
seen=set()
votes={}; groups = collections.defaultdict(list); out=[]
for _, r in rows("elctks"):
    if r[3:6]!=["000","0000","0"] or r[2]=="00": continue
    k=(*r[:3],int(r[6]))
    assert k not in votes
    votes[k]=(int(r[7]),r[9])
differences=collections.defaultdict(list)
for line,r in cand:
    p,c,d,t,l,n,name,party_code,sex,*_=r
    assert (t,l)==("000","0000")
    county = norm(base[p,c,"00"])
    choices = geo[county]
    if len(choices)==1:
        cid=choices[0]
    else:
        (cid,)=[x for x in choices if re.search(f"第0?{int(d)}选",x)]
    k=cid,int(n)
    assert k not in seen
    seen.add(k)
    b=cands[k]
    reg_gender={"1":"男","2":"女"}[sex]
    raw_inc=r[13]
    inc={"Y":True,"N":False,"0":None}[raw_inc]
    mark=r[14]
    v,vote_mark=votes[p,c,d,int(n)]
    assert vote_mark==mark, (line,vote_mark,mark)
    assert mark in ('','*','!')
    for field, orig, current in [
        ("name",norm(name),norm(b["candidate_name"])), ("party",party_norm(party[party_code]),party_norm(b["party_name"])),
        ("votes",v,b["votes"]), ("elected",bool(mark),b["elected_official"])]:
        if orig!=current: differences[field].append([b["candidacy_id"],line,orig,current])
    groups[(p,c,d)].append((reg_gender,mark,v,cid))
    assert b["gender"] is None
    assert b["incumbent_at_election"] is None
    # PR #199 delivered only 2001 Yilan regional gender, not official incumbency.
    if county != "宜兰县" or inc is not None:
        out.append([b["candidacy_id"],line,name,reg_gender if county!="宜兰县" else "",raw_inc,
                    "" if inc is None else str(inc).lower(),mark,party[party_code]])
assert seen==set(cands) and len(set(votes))==len(seen)
assert set(differences) == {"votes"} and len(differences["votes"]) == 39
csvfile("vote-discrepancies-do-not-import.csv","candidacy_id elcand_csv_line votes_official_archive votes_main",differences["votes"])
print("undeclared incumbent",[(r[1],r[2]) for r in out if r[4]=="0"])
profiles={tuple(r[:3]):(i,r) for i,r in rows("elprof") if r[3:6]==["000","0000","0"]}
recon=[]
for (p,c,d), members in groups.items():
    ids={r[3] for r in members}; assert len(ids)==1
    cid=ids.pop()
    computed=(len(members),sum(bool(r[1]) for r in members),
              sum(r[0]=="男" for r in members),sum(r[0]=="女" for r in members),
              sum(r[0]=="男" and bool(r[1]) for r in members),
              sum(r[0]=="女" and bool(r[1]) for r in members))
    source_key=(p,c,d) if (p,c,d) in profiles else (p,c,"00")
    line,s=profiles[source_key]
    rec=(tuple(map(int,s[11:17])),int(s[6]))
    assert computed==rec[0] and sum(r[2] for r in members)==rec[1], (cid,computed,rec,line)
    recon.append([cid,line,*computed,rec[1]])
print("outputs",len(out),"genders",collections.Counter(r[3] for r in out),"inc",collections.Counter(r[4] for r in out),"groups",len(recon))
for first in (1,146,291):
    csvfile(f"candidates-lines-{first}-{first+144}.csv","candidacy_id elcand_csv_line name_official gender_proposed incumbent_raw incumbent_proposed elected_mark party_official",
            [r for r in out if first<=r[1]<first+145])
csvfile("contest-validation.csv","contest_id elprof_csv_line candidates winners male_candidates female_candidates male_winners female_winners valid_votes",recon)

assert len(recon)==29 and sum(r[2] for r in recon)==434
assert sum(r[4] for r in recon)==353 and sum(r[5] for r in recon)==81
assert collections.Counter(r[4] for r in out)=={"Y":134,"N":298,"0":2}
assert sum(bool(r[3]) for r in out)==424
minorities=[]
for kind, dirname, size in [("plains","平原",9),("mountain","山原",12)]:
    folder=REG.replace("區域/",dirname+"/")
    subs = list(rows("elcand",folder))
    assert len(subs)==size
    target={int(x["ballot_number"]):x for x in ASSET["candidacies"] if f":{kind}:" in x["contest_id"]}
    assert len(target)==size
    conversion=json.loads(simpl({r[6] for _,r in subs}))
    for num,r in subs:
        b=target[int(r[5])]
        left=norm(conversion[r[6]])
        right=norm(b["candidate_name"])
        assert left==right,(left,right)
        assert b["incumbent_at_election"] is None and b["elected_official"]==bool(r[14])
        assert r[13] in ("N","Y")
        minorities.append([b["candidacy_id"],dirname,num,r[6],r[13],str(r[13]=="Y").lower()])
assert len(minorities)==21 and len({r[0] for r in minorities})==21
assert collections.Counter(r[4] for r in minorities)=={"Y":7,"N":14}
csvfile("minority-incumbency-only.csv","candidacy_id elcand_subfolder elcand_csv_line name_official incumbent_raw incumbent_proposed",minorities)
