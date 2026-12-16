#!/usr/bin/env python3
"""Guarded PR closure, dry-run by default. Never creates/removes protection or merges."""
import argparse
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import quote
from urllib.request import Request, urlopen

from pr_review_cache import (LEDGER, build_plan, check_receipt, git, git_blob,
                             positive_int, sha)
from pr_release_proof import (LIVE, ProofError, same_repo, verify_candidate,
                              verify_release, verify_run)

POLICY='config/pr-closure-policy.json'
REPO='AlexWei2048/taiwan-map-painter'

class CloseBlocked(ValueError):
    pass

class CloseUncertain(RuntimeError):
    pass

def require(ok, message):
    if not ok:
        raise CloseBlocked(message)

def assert_main(get, main):
    require(get('git/ref/heads/main')['object']['sha']==main,'main changed')

def assert_identity(repo, p, receipt, state):
    require(p.get('number')==receipt['number'] and p.get('state')==state
            and p.get('merged') is False and same_repo(p,repo)
            and p.get('head',{}).get('ref','').startswith('research/')
            and p['head'].get('sha')==receipt['head'],
            'PR state, head, or repository changed')

def assert_frozen(get, branch, head):
    require(isinstance(branch,str) and branch.startswith('research/'),'not research branch')
    path='branches/'+quote(branch,safe='')
    branch_data=get(path)
    require(branch_data.get('name')==branch and branch_data.get('protected') is True
            and branch_data.get('commit',{}).get('sha')==head,'branch missing, changed or not protected')
    protection=get(path+'/protection')
    for field,expected in (('lock_branch',True),('enforce_admins',True),
                           ('allow_force_pushes',False),('allow_deletions',False),
                           ('allow_fork_syncing',False)):
        require(protection.get(field,{}).get('enabled') is expected,
                'branch freeze not proven: '+field)

def execute_one(repo, receipt, main, live, get, ancestor, patch, append, history,
                apply=False, enabled=False):
    require(not apply or enabled,'write policy disabled')
    require(positive_int(receipt.get('number')) and sha(receipt.get('head'))
            and receipt.get('scope')=='data' and receipt.get('disposition')=='verified'
            and receipt.get('remaining')==[] and receipt.get('closureApproved') is True,
            'scope incomplete or not explicitly approved')
    n=receipt['number']
    key=dict(number=n,head=receipt['head'],main=main,reviewId=receipt.get('reviewId'),
             releaseMerge=receipt.get('release',{}).get('mergeSha'))
    def event(status, **fields):
        return dict(key,status=status,**fields)
    def fresh(state):
        assert_main(get,main)
        p=get('pulls/'+str(n))
        assert_identity(repo,p,receipt,state)
        assert_frozen(get,p['head']['ref'],receipt['head'])
        return p
    assert_main(get,main)
    initial=get('pulls/'+str(n))
    if initial.get('state')=='closed':
        assert_identity(repo,initial,receipt,'closed')
        prior=any(e.get('status')=='attempt_started' and
                  all(e.get(k)==v for k,v in key.items()) for e in history)
        if not prior:
            return event('already_closed_unattributed')
        try:
            verify_release(repo,receipt.get('release'),main,get,ancestor)
            verify_run(repo,get,live,main,{'push'},['verify-live'],LIVE)
            fresh('closed')
        except (ProofError,CloseBlocked) as exc:
            raise CloseUncertain('prior close needs reconciliation: '+str(exc)) from exc
        result=event('reconciled_closed')
        if apply:
            append(result)
        return result
    require(not initial.get('draft'), 'draft PR')
    try:
        verify_candidate(repo,receipt,main,live,get,ancestor)
    except ProofError as exc:
        raise CloseBlocked(str(exc)) from exc
    fresh('open')
    if not apply:
        return event('ready_dry_run')
    # Durable intent precedes the only write. Protection is never modified here.
    append(event('attempt_started',currentLiveRun=live))
    try:
        fresh('open')
        patch(n)
        fresh('closed')
    except Exception as exc:
        # The API might have applied the PATCH before its response was lost.
        # Do not blindly retry or reopen. Reconcile by fresh GET on next invocation.
        append(event('uncertain',errorType=type(exc).__name__))
        raise CloseUncertain('closure outcome uncertain; stop batch and reconcile') from exc
    result=event('closed_verified',currentLiveRun=live)
    append(result)
    return result

def main():
    from pr_backlog_audit import api
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo',type=Path,default=Path('.'))
    p.add_argument('--inventory',type=Path,required=True)
    p.add_argument('--current-live-run',type=int,required=True)
    p.add_argument('--journal',type=Path,required=True)
    p.add_argument('--limit',type=int,default=20)
    p.add_argument('--apply',action='store_true')
    a=p.parse_args()
    require(1<=a.limit<=50,'limit must be 1..50')
    current=git(a.repo,'rev-parse','HEAD').decode().strip()
    require(sha(current) and git(a.repo,'rev-parse','refs/heads/main').decode().strip()==current,
            'checkout must be main')
    policy=json.loads(git(a.repo,'show',current+':'+POLICY))
    require(policy.get('schemaVersion')==1 and policy.get('repository')==REPO,'wrong policy/repository')
    require(not a.apply or policy.get('applyEnabled') is True,'write policy disabled')
    token=os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN')
    require(not a.apply or bool(token),'write credential unavailable')
    root='https://api.github.com/repos/'+REPO+'/'
    def get(path):
        if path.endswith('/jobs'):
            url=root+path+'?per_page=100&filter=latest'
            rows,seen=[],set()
            while url:
                require(url not in seen,'job pagination loop')
                seen.add(url)
                data,url=api(url)
                rows.extend(data['jobs'])
            return {'jobs':rows}
        return api(root+path)[0]
    def check_events(n):
        url=root+'issues/'+str(n)+'/events?per_page=100'
        seen=set()
        while url:
            require(url not in seen and len(seen)<30, 'incomplete PR events')
            seen.add(url)
            events,url=api(url)
            require(isinstance(events,list) and not any(e.get('event') in ('closed','reopened')
                    for e in events),'previously closed or reopened; independent reconciliation required')
    def patch(n):
        require(a.apply and policy.get('applyEnabled') is True,'write disabled')
        require(n in targets and n not in policy['retired'],'target outside intent')
        req=Request(root+'pulls/'+str(n),method='PATCH',
                    data=json.dumps({'state':'closed'}).encode(),
                    headers={'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json',
                             'Content-Type':'application/json','User-Agent':'taiwan-map-painter-pr-close'})
        with urlopen(req,timeout=45) as response:
            json.load(response)
    def ancestor(older,newer):
        if older==newer:
            return True
        if subprocess.run(['git','-C',str(a.repo),'merge-base','--is-ancestor',older,newer],
                          stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:
            return True
        # A shallow checkout may lack the release ancestor. GitHub compare
        # operates on immutable SHAs, avoiding a full repository history fetch.
        d=get('compare/'+older+'...'+newer)
        return d.get('merge_base_commit',{}).get('sha')==older and d.get('status') in ('ahead','identical')
    assert_main(get,current)
    ledger=json.loads(git(a.repo,'show',current+':'+LEDGER))
    require(ledger.get('schemaVersion')==1,'unsupported receipt ledger')
    receipts=ledger['receipts']
    snap=json.loads(a.inventory.read_text(encoding='utf-8'))
    blob=lambda path:git_blob(a.repo,current,path)
    pre=build_plan(snap,receipts,current,blob)
    require(not pre['missingFromScan'],'incomplete inventory')
    index={r['number']:r for r in receipts}
    if a.apply:
        from pr_pilot_window import authorized
        require(authorized(policy,current,a.current_live_run), 'outside dispatcher event')
        from pr_guarded_apply import select
        folder = a.inventory.parent
        checks = [json.loads(line) for line in (folder/'dry-run.jsonl').read_text().splitlines()]
        intent = select(policy, receipts, snap, checks)
        require(intent and json.loads((folder/'intent.json').read_text())==intent, 'intent changed')
        targets = [e['number'] for e in intent]
        require(len(targets)==a.limit and set(targets)<=set(pre['closurePreflight']), 'invalid batch')
        require(os.getenv('INTENT_ID','').isdigit(), 'missing persisted intent')
    # Local process lock only. Production invocation must also use the sole
    # main-chat dispatcher / shared concurrency group, not a parallel publisher.
    a.journal.parent.mkdir(parents=True,exist_ok=True)
    with a.journal.open('a+',encoding='utf-8') as journal:
        fcntl.flock(journal,fcntl.LOCK_EX|fcntl.LOCK_NB)
        journal.seek(0)
        history=[json.loads(line) for line in journal if line.strip()]
        def append(event):
            row=dict(event,at=dt.datetime.now(dt.timezone.utc).isoformat())
            journal.write(json.dumps(row,ensure_ascii=False)+'\n')
            journal.flush()
            os.fsync(journal.fileno())
            history.append(row)
        # Resume attempts even if the current inventory already sees them closed.
        unresolved=set()
        for event in history:
            n=event.get('number')
            if event.get('status') in ('attempt_started','uncertain'):
                unresolved.add(n)
            elif event.get('status') in ('closed_verified','reconciled_closed'):
                unresolved.discard(n)
        rows={p['number']:p for p in snap['prs']}
        numbers=sorted(unresolved)+[n for n in pre['closurePreflight'] if n not in unresolved]
        if a.apply:
            require(not history, 'non-empty journal needs reconciliation')
            numbers = targets
        else:
            numbers = [n for n in numbers if index[n].get('closureApproved') is True
                       and n not in policy.get('retired', [])]
            if numbers:
                start = ((int(os.getenv('GITHUB_RUN_NUMBER','1'))-1)*a.limit) % len(numbers)
                numbers = numbers[start:] + numbers[:start]
        for n in numbers[:a.limit]:
            if n not in index or n not in rows or check_receipt(index[n],rows[n],blob):
                append(dict(number=n,main=current,status='blocked',reason='receipt or dependencies changed'))
                if n in unresolved:
                    raise CloseUncertain('unresolved attempt has stale evidence')
                continue
            # A stale attempt from an earlier main is not safe to repeat.
            if n in unresolved and not any(e.get('number')==n and e.get('status')=='attempt_started'
                                           and e.get('head')==index[n]['head'] and e.get('main')==current
                                           for e in history):
                raise CloseUncertain('unresolved attempt belongs to another version')
            try:
                if a.apply:
                    check_events(n)
                result=execute_one(REPO,index[n],current,a.current_live_run,get,ancestor,
                                   patch,append,list(history),a.apply,policy.get('applyEnabled') is True)
                if result['status'] not in ('closed_verified','reconciled_closed') or not a.apply:
                    append(result)
            except CloseBlocked as exc:
                append(dict(number=n,main=current,status='blocked',reason=str(exc)))
                if n in unresolved:
                    raise CloseUncertain('unresolved attempt blocked; stop batch') from exc
                assert_main(get,current)
        assert_main(get,current)
        print(json.dumps({'mode':'apply' if a.apply else 'dry-run','main':current,
                          'eligibleOrUnresolved':len(numbers),'journal':str(a.journal),
                          'dataIncrement':0},ensure_ascii=False))
if __name__=='__main__':
    main()
