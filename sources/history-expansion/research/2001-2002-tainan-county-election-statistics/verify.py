import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
county="台南县"
core=["registered","cast","valid","invalid"]
official=["registered_voters","ballots_cast","valid_votes","invalid_votes"]
parties={"中国国民党":"kmt","民主进步党":"dpp","亲民党":"pfp"}

def load(path):
    return json.loads((root/"assets"/path).read_text(encoding="utf-8"))

def profiles(r):
    return [r.get(k) for k in official]

l=load("history-legislative-2001.json")
t=load("history-legislative-turnout-2001.json")["ballots"]["regional"]
m=load("history-local-2001.json")
a=load("history-local-2002.json")
c=load("history-council-town-2002.json")
con={k["contest_id"]:k for k in a["contests"] if k["county_name"]==county}
cp={p["candidacy_id"]:p["party_name"] for p in a["candidacies"]}
have={("legislative",town):v for town,v in t["town"][county].items()}
have[("legislative","全县")]=t["county"][county]
have.update({("mayor",p["town"]):profiles(p) for p in m["townProfiles"] if p["county"]==county and p["office"]=="mayor"})
have.update({("township",p["district_name"]):profiles(p) for p in con.values() if p["election_id"]=="2002-township"})
council=[p for p in con.values() if p["election_id"]=="2002-council" and p["electorate"]=="regional"]
have["council","全县"]=[sum(x[i] for x in map(profiles,council)) for i in range(4)]
for office in ("mayor","township"):
    have[office,"全县"]=[sum(v[i] for (o,town),v in have.items() if o==office and town!="全县") for i in range(4)]
votes=defaultdict(Counter)
def add(office,town,party,count):
    if not isinstance(count,int): return
    k=parties.get(party,"independent_and_other")
    votes[office,town][k]+=count
    votes[office,"全县"][k]+=count
for office, doc in [("legislative",l),("mayor",m),("township",a)]:
    for r in doc["rows"]:
        if r["county"]==county and r["level"]=="town" and r["type"]==office and r["electorate"]=="regional":
            add(office,r["town"],r["party"],r["votes"])
for p in c["contests"]:
    if p["county"]==county and p["electorate"]=="regional":
        for r in p["rows"]:
            add("council",r["town"],cp[r["candidacy_id"]],r["votes"])
stats=defaultdict(Counter)
diff=[]
report=[]
num_cols=["stations","kmt","dpp","pfp","independent_and_other",*core,"issued_not_cast","issued","unused"]
with (here/"township-observations.csv").open(encoding="utf-8",newline="") as f:
    for r in csv.DictReader(f):
        o,town=r["office"],r["town"]
        for k in num_cols:
            r[k]=None if r[k]=="" else int(r[k])
        report.append(r)
        s=stats[o]
        s["source_rows"]+=1
        def compare(kind,k,old,new):
            if old is None:
                s[kind+"_uncompared"]+=1
            elif old==new:
                s[kind+"_match"]+=1
            else:
                s[kind+"_diff"]+=1
                diff.append([o,town,kind,k,old,new,new-old])
        for i,k in enumerate(core):
            compare("official_core",k,have.get((o,town),[None]*4)[i],r[k])
        for k in ("kmt","dpp","pfp","independent_and_other"):
            if r[k] is not None:
                compare("party_aggregate",k,votes[o,town][k] if votes[o,town] else None,r[k])
        for k,new in {
            "cast":r["valid"]+r["invalid"],
            "issued":r["cast"]+r["issued_not_cast"],
            "registered":r["issued"]+r["unused"],
            "valid":sum(r[k] or 0 for k in ("kmt","dpp","pfp","independent_and_other"))
        }.items():
            compare("internal",k,r[k],new)
        compare("turnout_basis_points","turnout",int(r["turnout_pct_printed"].replace(".","")),round(10000*r["cast"]/r["registered"]))
for o in stats:
    items=[r for r in report if r["office"]==o]
    assert len(items)==32 and len({r["town"] for r in items})==32
    total=next(r for r in items if r["town"]=="全县")
    for k in num_cols:
        if total[k] is not None:
            n=sum(r[k] for r in items if r["town"]!="全县")
            if n!=total[k]:
                diff.append([o,"全县","town_to_county",k,total[k],n,n-total[k]])
    if o=="council":
        bytown={r["town"]:r for r in items}
        for p in council:
            for k,ck in zip(core,official):
                n=sum(bytown[town][k] for town in p["scope_names"])
                if n!=p[ck]:
                    diff.append([o,p["district_name"],"district_core",k,p[ck],n,n-p[ck]])
                else:
                    stats[o]["district_core_match"]+=1
if len(sys.argv)>1 and sys.argv[1]=="--diff":
    w=csv.writer(sys.stdout,lineterminator="\n")
    w.writerow(["office","area","comparison","field","baseline","comparison_value","difference"])
    w.writerows(diff)
else:
    print(json.dumps(stats,ensure_ascii=False,indent=2))
    print(f"Checked {len(report)} source rows; {len(diff)} discrepancies recorded.")
    if (here/"differences.csv").exists():
        with (here/"differences.csv").open(encoding="utf-8",newline="") as f:
            expected=list(csv.reader(f))[1:]
        assert expected==[[str(x) for x in r] for r in diff]
