#!/usr/bin/env python3
"""Read-only research package gate; no execution of untrusted replay scripts."""
import argparse
import hashlib
import json
import re
import tempfile
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

QUEUES = {"regular", "by-election", "village-regular", "village-by-election"}
ROLES = {"raw", "structured", "candidate", "evidence", "reconciliation", "replay", "remaining"}
SOURCES = {"nccu", "taiwanvotes", "cec"}
SOURCE_STATES = {"record", "no_record", "unavailable", "unchecked"}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def load(path):
    def pairs(items):
        result = {}
        for k, v in items:
            require(k not in result, "duplicate JSON key: " + k)
            result[k] = v
        return result
    return json.loads(Path(path).read_text(encoding="utf-8"), object_pairs_hook=pairs,
                      parse_constant=lambda v: (_ for _ in ()).throw(ValueError(v)))

def safe_path(root, relative):
    require(isinstance(relative, str) and relative and not Path(relative).is_absolute()
            and "\\" not in relative and ".." not in Path(relative).parts,
            "unsafe path: " + str(relative))
    root = Path(root).resolve()
    path = (root / relative).resolve()
    require(path.is_relative_to(root), "path outside root: " + relative)
    return path

def key(task):
    require(task["queue"] in QUEUES and isinstance(task["taskId"], str)
            and task["taskId"].strip(), "invalid task key")
    return task["queue"] + ":" + task["taskId"]

def nonnegative(value):
    return type(value) is int and value >= 0

def validate(root):
    m = load(safe_path(root, "research-package.json"))
    require(m["schemaVersion"] == 2, "schema version")
    require(re.fullmatch(r"[0-9a-f]{40}", m["baseSha"]) and set(m["baseSha"]) != {"0"}, "base SHA")
    require(m["batchId"].strip() and m["owner"].strip(), "batch identity")
    tasks = set()
    for task in m["tasks"]:
        k = key(task)
        require(k not in tasks and task["scope"].strip(), "duplicate or empty task: " + k)
        tasks.add(k)
    require(tasks, "no tasks")
    files = {}
    for item in m["files"]:
        p = item["path"]
        require(p not in files and item["role"] in ROLES, "duplicate or invalid file: " + p)
        f = safe_path(root, p)
        require(f.is_file() and re.fullmatch(r"[0-9a-f]{64}", item["sha256"]), "missing file or digest: " + p)
        require(hashlib.sha256(f.read_bytes()).hexdigest() == item["sha256"], "digest mismatch: " + p)
        files[p] = item["role"]
    require(ROLES <= set(files.values()), "missing package role")
    evidence = set()
    for e in m["evidence"]:
        require(e["id"] and e["id"] not in evidence and e["locator"].strip()
                and e["url"].startswith(("https://", "http://"))
                and files.get(e["rawPath"]) == "raw", "invalid evidence")
        require(set(e["primary"]) == SOURCES and set(e["primary"].values()) <= SOURCE_STATES,
                "invalid source states")
        evidence.add(e["id"])
    require(evidence, "no evidence")
    check_ids = set()
    for c in m["checks"]:
        require(c["id"] and c["id"] not in check_ids, "duplicate check")
        check_ids.add(c["id"])
        if c["kind"] == "turnout":
            n, t, v, i = (c[x] for x in ("electorate", "cast", "valid", "invalid"))
            require(all(map(nonnegative, (n,t,v,i))) and n >= t == v+i, "turnout mismatch: " + c["id"])
        elif c["kind"] == "sum":
            require(c["parts"] and all(map(nonnegative, c["parts"])) and nonnegative(c["total"])
                    and sum(c["parts"]) == c["total"], "sum mismatch: " + c["id"])
        else:
            raise ValueError("unknown check kind")
    require(check_ids, "no arithmetic checks")
    seen = set()
    for c in m["candidates"]:
        require(key(c) in tasks and c["evidenceIds"] and set(c["evidenceIds"]) <= evidence,
                "candidate without task or evidence")
        require(c["file"].startswith("assets/") and c["file"].endswith(".json"), "unsupported target")
        safe_path(root, c["file"])
        parts = pointer_parts(c["pointer"])
        target = (c["file"], tuple(parts))
        require(target not in seen, "duplicate candidate target")
        require(not any(f == target[0] and (p[:len(parts)] == tuple(parts) or tuple(parts)[:len(p)] == p)
                        for f,p in seen), "overlapping candidate targets")
        seen.add(target)
        for field in ("expected", "value"):
            require(field in c and type(c[field]) in (str,int,float,bool,type(None)), "only scalar replacement")
        require(c["value"] is not None, "candidate must not erase data")
    require(isinstance(m["remaining"], list), "remaining must be explicit")
    return m

def pointer_parts(pointer):
    require(isinstance(pointer,str) and pointer.startswith("/") and not re.search(r"~(?![01])",pointer),
            "invalid JSON pointer")
    return [p.replace("~1","/").replace("~0","~") for p in pointer[1:].split("/")]

def lookup(data, pointer):
    for p in pointer_parts(pointer):
        if isinstance(data, list):
            require(re.fullmatch(r"0|[1-9][0-9]*",p), "invalid array index")
            data = data[int(p)]
        elif isinstance(data, dict):
            data = data[p]
        else:
            raise ValueError("not a container")
    return data

def equal(a,b):
    return type(a) is type(b) and a == b

def plan(m, repo):
    data = {}
    results = []
    for c in m["candidates"]:
        try:
            f = c["file"]
            if f not in data:
                data[f] = load(safe_path(repo,f))
            current = lookup(data[f],c["pointer"])
            status = ("same_value_only" if equal(current,c["value"]) else
                      "candidate" if equal(current,c["expected"]) else "conflict")
        except (OSError, KeyError, IndexError, ValueError, TypeError) as e:
            status, current = "unreadable_or_missing", None
        results.append({"taskKey":key(c), "file":c["file"],"pointer":c["pointer"],
                        "status":status,"current":current,"proposed":c["value"]})
    return {"counts":dict(Counter(x["status"] for x in results)), "rows":results}

def backlog(rows):
    if isinstance(rows,dict):
        rows = rows["prs"]
    active = [p for p in rows if p["kind"] == "research" and p["state"] not in
              {"closed","verified","superseded"}]
    require(len({p["number"] for p in rows}) == len(rows), "duplicate PR snapshot")
    claims = defaultdict(set)
    for p in active:
        for k in p.get("taskKeys",[]):
            claims[k].add(p["number"])
    ready = sum(p["state"] == "ready" for p in active)
    n = len(active)
    return {"researchActive":n,"ready":ready,"unknownTaskKeys":sum(not p.get("taskKeys") for p in active),
            "mode":"stop_new" if n>=50 else "drain" if n>=20 or ready>=10 else
            "resume_eligible" if n<10 and ready<5 else "hold",
            "duplicateClaims":{k:sorted(v) for k,v in claims.items() if len(v)>1}}

def work_phase(snapshot):
    """Read-only gate for a fresh, complete GitHub snapshot and backlog handoff."""
    main, observed = snapshot.get("main"), snapshot.get("observedMain")
    n, ready = snapshot.get("openResearch"), snapshot.get("ready")
    previous = snapshot.get("previousMode")
    checks = snapshot.get("resumeChecks")
    reasons = []
    mode = "stop_new"
    if not isinstance(main, str) or not re.fullmatch(r"[0-9a-f]{40}", main) or observed != main:
        reasons.append("unstable_main")
    if snapshot.get("paginationComplete") is not True:
        reasons.append("incomplete_open_pr_snapshot")
    if type(n) is not int or n < 0:
        reasons.append("unknown_open_research")
    if previous not in ("stop_new", "replenish", "drain"):
        reasons.append("unknown_previous_mode")
    if not reasons:
        if n >= 50:
            reasons.append("research_at_stop_threshold")
        elif type(ready) is not int or not 0 <= ready <= n:
            reasons.append("unknown_ready")
        elif previous == "stop_new":
            if n >= 10 or ready >= 5:
                reasons.append("resume_threshold_not_met")
            if not isinstance(checks, dict):
                checks = {}
            reasons.extend(key for key in ("readyIntakeClear", "feedbackClear", "residualsTracked", "policyAllows")
                           if checks.get(key) is not True)
            if not reasons:
                mode = "replenish"
        elif not isinstance(checks, dict) or checks.get("policyAllows") is not True:
            reasons.append("policyAllows")
        else:
            mode = "drain" if n >= 20 or ready >= 10 else "replenish"
    return {"main":main, "openResearch":n, "ready":ready, "previousMode":previous,
            "mode":mode, "routineResearchEligible":mode != "stop_new",
            "acceptanceContinues":True, "reasons":reasons, "safeForMutation":False}


def stage(m, package, repo, approval, out):
    """Prepare isolated files; never write to the production checkout."""
    a = load(approval)
    digest = hashlib.sha256(safe_path(package,"research-package.json").read_bytes()).hexdigest()
    require(a["manifestSha256"] == digest and a["reviewer"] == "main-chat"
            and re.fullmatch(r"[0-9a-f]{40}",a["reviewHead"])
            and a["reason"].strip(), "missing pinned independent approval")
    selected = {(x["file"],x["pointer"]) for x in a["approvedTargets"]}
    require(selected and len(selected)==len(a["approvedTargets"]), "invalid approval targets")
    changes = {(c["file"],c["pointer"]):c for c in m["candidates"]}
    require(selected <= changes.keys(), "unknown approval target")
    repo = Path(repo).resolve()
    out = Path(out).resolve()
    require(not out.exists() and not out.is_relative_to(repo) and not repo.is_relative_to(out),
            "output must be new and outside production repository")
    files = {}
    for target in sorted(selected):
        c = changes[target]
        f = c["file"]
        if f not in files:
            files[f] = load(safe_path(repo,f))
        doc = files[f]
        require(equal(lookup(doc,c["pointer"]),c["expected"]), "stale expected value: "+str(target))
        require(not equal(c["expected"],c["value"]), "already same value: "+str(target))
        parts = pointer_parts(c["pointer"])
        parent = doc
        for p in parts[:-1]:
            parent = parent[int(p)] if isinstance(parent,list) else parent[p]
        last = int(parts[-1]) if isinstance(parent,list) else parts[-1]
        parent[last] = c["value"]
    out.mkdir(parents=True)
    for name,doc in files.items():
        p = safe_path(out,name)
        p.parent.mkdir(parents=True,exist_ok=True)
        p.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+chr(10),encoding="utf-8")
    return {"stagedTargets":len(selected),"files":sorted(files),"output":str(out),
            "formalImport":False,"packageSha256":digest}

TRANSITIONS = {
    "open":{"claimed"}, "claimed":{"researching","blocked"},
    "researching":{"ready","blocked"}, "ready":{"reviewing","needs_revision"},
    "reviewing":{"accepted","needs_revision","blocked"}, "needs_revision":{"researching"},
    "blocked":{"claimed","researching","reviewing"}, "accepted":{"staged","needs_revision"},
    "staged":{"merged","needs_revision"}, "merged":{"deployed"}, "deployed":{"verified"},
    "verified":{"closed","needs_revision"}, "closed":set()
}
MAIN_STATES = {"reviewing","accepted","staged","merged","deployed","verified","closed"}
def ledger(events):
    states = {}
    for e in events:
        k = key(e)
        old = states.get(k,"open")
        new = e["state"]
        require(new in TRANSITIONS.get(old,set()), "invalid transition: "+k+" "+old+" -> "+new)
        require(e["actor"] in {"main-chat","eggroll"} and e["at"].strip() and e["reason"].strip()
                and re.fullmatch(r"[0-9a-f]{40}",e["head"]), "missing event provenance")
        require(new not in MAIN_STATES or e["actor"]=="main-chat", "review authority")
        if new=="accepted":
            require(e.get("acceptanceRef") and e.get("independentReplayRef"),"missing review receipts")
        if new in {"merged","deployed","verified","closed"}:
            require(re.fullmatch(r"[0-9a-f]{40}",e.get("releaseSha","")), "missing release SHA")
        if new in {"verified","closed"}:
            require(e.get("liveVerificationRef"),"missing live verification")
        if new=="closed":
            require(e.get("remaining")==[] and e.get("actualDataRef"),"remaining work or missing data proof")
        states[k] = new
    return {"states":states,"counts":dict(Counter(states.values()))}

def replay_raw(m, package, independent):
    package = Path(package).resolve()
    independent = Path(independent).resolve()
    require(independent != package and not independent.is_relative_to(package),
            "independent input must not be the research package")
    rows = []
    for item in m["files"]:
        if item["role"] != "raw":
            continue
        p = safe_path(independent,item["path"])
        original = safe_path(package,item["path"])
        require(p != original,"same original path")
        if not p.is_file():
            status = "not_retrieved"
        elif hashlib.sha256(p.read_bytes()).hexdigest() == item["sha256"]:
            status = "bytes_match"
        else:
            status = "bytes_conflict"
        rows.append({"path":item["path"],"status":status})
    return {"rows":rows,"counts":dict(Counter(x["status"] for x in rows)),
            "independentSourceAuthenticityConfirmed":False,"readyForHumanReplay":all(x["status"]=="bytes_match" for x in rows)}

def git(repo,*args):
    return subprocess.check_output(["git","-C",str(repo),*args],text=True).strip()

def branch_check(repo, base, head):
    require(re.fullmatch(r"[0-9a-f]{40}",base) and re.fullmatch(r"[0-9a-f]{40}",head),
            "use fixed commit SHAs")
    mergebase = git(repo,"merge-base",base,head)
    def paths(to):
        return set(git(repo,"diff","--name-only",mergebase,to).splitlines())
    overlap = sorted(paths(base)&paths(head))
    probe = subprocess.run(["git","-C",str(repo),"merge-tree","--write-tree",base,head],
                           capture_output=True,text=True)
    require(probe.returncode in {0,1},"merge-tree unavailable or failed: "+probe.stderr)
    return {"base":base,"head":head,"mergeBase":mergebase,"overlap":overlap,
            "potentialConflict":probe.returncode==1,"mergeTreeOutput":probe.stdout,
            "requiresSemanticReview":True}

def evidence_presence(repo, base, head, paths):
    require(re.fullmatch(r"[0-9a-f]{40}",base) and re.fullmatch(r"[0-9a-f]{40}",head),"use fixed commit SHAs")
    rows = []
    for path in paths:
        safe_path(repo,path)
        require(path.startswith(("sources/history-expansion/research/","reports/research-handoffs/")),
                "only research paths")
        def blob(commit):
            try:
                return git(repo,"rev-parse","--verify",commit+":"+path)
            except subprocess.CalledProcessError:
                return None
        a,b = blob(head),blob(base)
        rows.append({"path":path,"headBlob":a,"baseBlob":b,
                     "status":"identical" if a and a==b else "missing_or_changed"})
    return {"rows":rows,"allExact":bool(rows) and all(x["status"]=="identical" for x in rows),
            "formalAcceptance":False,"mayClose":False}

def metrics(records):
    """Measure explicitly recorded unique field gains, never PR count as gain."""
    from datetime import datetime
    accepted = set()
    reviewed = set()
    durations = []
    gains = defaultdict(set)
    corrections = defaultdict(set)
    seen_ci = Counter()
    for row in records:
        if row.get("taskKey"):
            k = row["taskKey"]
            if row.get("reviewStartedAt"):
                reviewed.add(k)
            if row.get("acceptedAt") and row.get("acceptanceRef") and k in reviewed:
                accepted.add(k)
                if row.get("readyAt"):
                    a = datetime.fromisoformat(row["acceptedAt"].replace("Z","+00:00"))
                    b = datetime.fromisoformat(row["readyAt"].replace("Z","+00:00"))
                    require(a.tzinfo and b.tzinfo and a>=b,"invalid acceptance times")
                    durations.append((a-b).total_seconds()/3600)
        if row.get("releaseSha") and row.get("liveVerificationRef"):
            require(re.fullmatch(r"[0-9a-f]{40}",row["releaseSha"]),"invalid publication SHA")
            for item in row.get("actualChanges",[]):
                require(item["id"] and item["kind"] in {"vote_cell","statistics_field","candidate_field","mapping","exact_boundary","geography_event","evidence"},"invalid gain")
                if item["change"]=="new" and item["kind"]!="evidence":
                    gains[item["kind"]].add(item["id"])
                elif item["change"]=="correction":
                    corrections[item["kind"]].add(item["id"])
        for run in row.get("ciRuns",[]):
            require(run["head"] and run["check"] and run["runId"] and run["attempt"],"invalid CI reference")
            seen_ci[(run["head"],run["check"],run["runId"],run["attempt"])]=1
    groups=Counter((h,c) for h,c,_,_ in seen_ci)
    return {"reviewedTaskKeys":len(reviewed),"acceptedTaskKeys":len(accepted),
            "acceptanceRate":len(accepted)/len(reviewed) if reviewed else None,
            "acceptanceHoursSamples":len(durations),
            "meanAcceptanceHours":sum(durations)/len(durations) if durations else None,
            "publishedNewByKind":{k:len(v) for k,v in gains.items()},
            "publishedCorrectionsByKind":{k:len(v) for k,v in corrections.items()},
            "uniqueCiAttempts":len(seen_ci),"repeatCiAttempts":sum(n-1 for n in groups.values()),
            "note":"Only explicit event records; unknown coverage must not be interpreted as zero."}

def selftest():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        (root/"assets").mkdir()
        (root/"assets"/"x.json").write_text('{"a":null,"b":0,"c":1}')
        base = {"queue":"regular","taskId":"t","file":"assets/x.json"}
        m = {"candidates":[dict(base,pointer="/a",expected=None,value=8),
             dict(base,pointer="/b",expected=None,value=0),dict(base,pointer="/c",expected=0,value=2),
             dict(base,pointer="/missing",expected=None,value=2)]}
        assert plan(m,root)["counts"] == {"candidate":1,"same_value_only":1,"conflict":1,"unreadable_or_missing":1}
        assert not equal(False,0)
        try:
            safe_path(root,"../x")
        except ValueError:
            pass
        else:
            raise AssertionError("path traversal")
        rows = [{"number":i,"kind":"research","state":"ready","taskKeys":["t"]} for i in range(50)]
        assert backlog(rows)["mode"] == "stop_new"
        assert len(backlog(rows)["duplicateClaims"]["t"]) == 50
        files = []
        for role in sorted(ROLES):
            f = root/(role+".txt")
            f.write_text(role)
            files.append({"role":role,"path":f.name,"sha256":hashlib.sha256(f.read_bytes()).hexdigest()})
        manifest = {"schemaVersion":2,"baseSha":"1"*40,"batchId":"test","owner":"test",
                    "tasks":[{"queue":"regular","taskId":"t","scope":"test"}],"files":files,
                    "evidence":[{"id":"e","url":"https://example.invalid","locator":"p1","rawPath":"raw.txt",
                                 "primary":dict.fromkeys(SOURCES,"unchecked")}],
                    "checks":[{"id":"v","kind":"turnout","electorate":10,"cast":9,"valid":8,"invalid":1}],
                    "candidates":[dict(base,pointer="/a",expected=None,value=8,evidenceIds=["e"])],"remaining":[]}
        path = root/"research-package.json"
        path.write_text(json.dumps(manifest))
        validate(root)
        approval = root/"approval.json"
        approval.write_text(json.dumps({"manifestSha256":hashlib.sha256(path.read_bytes()).hexdigest(),
            "reviewer":"main-chat","reviewHead":"1"*40,"reason":"test only",
            "approvedTargets":[{"file":"assets/x.json","pointer":"/a"}]}))
        with tempfile.TemporaryDirectory() as dest:
            output=Path(dest)/"staged"
            stage(manifest,root,root,approval,output)
            assert load(output/"assets/x.json")["a"]==8 and load(root/"assets/x.json")["a"] is None
            raw=Path(dest)/"raw.txt"
            raw.write_text("raw")
            assert replay_raw(manifest,root,dest)["readyForHumanReplay"]
            raw.write_text("wrong")
            assert not replay_raw(manifest,root,dest)["readyForHumanReplay"]
        events=[dict(queue="regular",taskId="t",state="claimed",actor="eggroll",at="test",reason="test",head="1"*40)]
        assert ledger(events)["states"]=={"regular:t":"claimed"}
        try:
            ledger(events+[dict(events[0],state="closed")])
        except ValueError:
            pass
        else:
            raise AssertionError("invalid closure accepted")
        manifest["checks"][0]["valid"] = 7
        path.write_text(json.dumps(manifest))
        try:
            validate(root)
        except ValueError:
            pass
        else:
            raise AssertionError("invalid reconciliation accepted")
    assert metrics([])["acceptanceRate"] is None
    record={"releaseSha":"1"*40,"liveVerificationRef":"run", "actualChanges":[{"id":"x","kind":"vote_cell","change":"new"},{"id":"y","kind":"evidence","change":"new"}]}
    assert metrics([record,record])["publishedNewByKind"]=={"vote_cell":1}
    return {"selftest":"passed"}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("command",choices=["validate","plan","stage","replay","branch-check","evidence-presence","backlog","phase","ledger","metrics","selftest"])
    p.add_argument("path",nargs="?")
    p.add_argument("--repo",default=".")
    p.add_argument("--approval")
    p.add_argument("--out")
    p.add_argument("--independent")
    p.add_argument("--base")
    p.add_argument("--head")
    a=p.parse_args()
    if a.command=="selftest":
        result=selftest()
    elif a.command=="backlog":
        result=backlog(load(a.path))
    elif a.command=="phase":
        result=work_phase(load(a.path))
    elif a.command=="ledger":
        result=ledger(load(a.path))
    elif a.command=="metrics":
        result=metrics(load(a.path))
    elif a.command=="branch-check":
        result=branch_check(a.repo,a.base,a.head)
    elif a.command=="evidence-presence":
        result=evidence_presence(a.repo,a.base,a.head,load(a.path))
    else:
        m=validate(a.path)
        if a.command=="replay":
            require(a.independent,"replay needs independently obtained raw files")
            result=replay_raw(m,a.path,a.independent)
        elif a.command=="stage":
            require(a.approval and a.out,"stage needs --approval and --out")
            result=stage(m,a.path,a.repo,a.approval,a.out)
        else:
            result=plan(m,a.repo) if a.command=="plan" else {"structural_validation":"passed","tasks":len(m["tasks"]),
                                                            "candidates":len(m["candidates"])}
    print(json.dumps(result,ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
