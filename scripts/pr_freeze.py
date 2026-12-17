"""Optional, isolated create-only protection for independently approved research heads."""
import json
import os
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from pr_close_batch import CloseBlocked, REPO, POLICY, assert_identity, assert_main, assert_frozen, require
from pr_dispatch import get, read
from pr_lifecycle_scan import collect, plan
from pr_pilot_window import authorized
from pr_release_proof import LIVE, verify_candidate
from pr_review_cache import LEDGER, build_plan, git, git_blob


def safe_ref(branch):
    return bool(re.fullmatch(r'research/[A-Za-z0-9][A-Za-z0-9._/-]*', branch)
                and '..' not in branch and '//' not in branch and not branch.endswith('/'))


def lock_diagnostic(reason, headers, status=None):
    # Do not echo the GraphQL body, provider message, request headers, or credentials.
    req_id = headers.get('X-GitHub-Request-Id', '') if headers is not None else ''
    request = req_id if re.fullmatch(r'[0-9A-Fa-f]{2,32}(?::[0-9A-Fa-f]{2,32}){2,6}', req_id) else 'unavailable'
    return ('protection creation not confirmed; github_reason=' + reason
            + (f' http_status={status}' if status is not None else '') + ' request_id=' + request)


def graphql_lock_reason(errors):
    items = [e for e in errors if isinstance(e, dict)] if isinstance(errors, list) else []
    msgs = ' '.join(str(e.get('message', '')) for e in items).lower()
    codes = {str(e.get('type', '')).upper() for e in items}
    if 'RATE_LIMITED' in codes or 'rate limit' in msgs or 'abuse detection' in msgs:
        return 'RATE_LIMITED'
    if ('branch protection' in msgs or 'protection rule' in msgs) and any(
            w in msgs for w in ('maximum', 'too many', 'limit reached', 'exceeded')):
        return 'RULE_CAPACITY_LIMIT'
    if any(w in msgs for w in ('already exists', 'already taken', 'has already been taken')):
        return 'RULE_ALREADY_EXISTS'
    if codes & {'FORBIDDEN', 'UNAUTHORIZED', 'INSUFFICIENT_SCOPES'} or any(
            w in msgs for w in ('resource not accessible', 'permission', 'not authorized')):
        return 'GRAPHQL_ACCESS_DENIED'
    if 'NOT_FOUND' in codes or 'could not resolve' in msgs:
        return 'GRAPHQL_RESOURCE_NOT_FOUND'
    if codes & {'UNPROCESSABLE', 'VALIDATION_FAILED'}:
        return 'GRAPHQL_VALIDATION_FAILED'
    return 'UNCLASSIFIED_GRAPHQL_ERROR'


def create_lock(node, branch):
    require(safe_ref(branch), 'invalid pattern')
    query = """mutation($input:CreateBranchProtectionRuleInput!){
        createBranchProtectionRule(input:$input){branchProtectionRule{pattern lockBranch}}
    }"""
    inputs = dict(repositoryId=node, pattern=branch, lockBranch=True, isAdminEnforced=True,
                  allowsForcePushes=False, allowsDeletions=False, lockAllowsFetchAndMerge=False)
    req = Request('https://api.github.com/graphql',
                  data=json.dumps(dict(query=query, variables=dict(input=inputs))).encode(),
                  headers={'Authorization':'Bearer '+os.environ['FREEZE_TOKEN'],
                           'Content-Type':'application/json'})
    try:
        with urlopen(req,timeout=45) as response:
            headers = response.headers
            result = json.load(response)
    except HTTPError as exc:
        code = exc.code
        headers = exc.headers
        limited = code == 429 or (code == 403 and headers is not None and
                                  (headers.get('X-RateLimit-Remaining') == '0' or headers.get('Retry-After')))
        reason = ('RATE_LIMITED' if limited else 'HTTP_ACCESS_DENIED' if code in (401, 403)
                  else 'HTTP_SERVER_ERROR' if 500 <= code < 600 else 'HTTP_REQUEST_REJECTED')
        raise CloseBlocked(lock_diagnostic(reason, headers, code)) from None
    except (URLError, TimeoutError):
        raise CloseBlocked(lock_diagnostic('NETWORK_ERROR', None)) from None
    except (ValueError, UnicodeError):
        raise CloseBlocked(lock_diagnostic('INVALID_JSON_RESPONSE', None)) from None
    require(isinstance(result, dict), lock_diagnostic('LOCK_RESPONSE_MISMATCH', headers))
    if result.get('errors'):
        raise CloseBlocked(lock_diagnostic(graphql_lock_reason(result['errors']), headers))
    data = result.get('data')
    created = data.get('createBranchProtectionRule') if isinstance(data, dict) else None
    rule = created.get('branchProtectionRule') if isinstance(created, dict) else None
    require(rule == dict(pattern=branch, lockBranch=True), lock_diagnostic('LOCK_RESPONSE_MISMATCH', headers))


def main():
    policy = json.loads(Path(POLICY).read_text())
    head = git('.', 'rev-parse', 'HEAD').decode().strip()
    live = int(os.environ['LIVE_RUN'])
    require(policy['repository']==REPO and authorized(policy,head,live), 'invalid trigger')
    base, prs = collect(REPO,read)
    snap = plan(base,prs,{})
    require(not snap['openRelease'] and base==head, 'release active or stale')
    ledger = json.loads(Path(LEDGER).read_text())['receipts']
    pre = build_plan(snap,ledger,head,lambda path: git_blob('.',head,path))
    targets = json.loads(os.environ['FREEZE_TARGETS'])
    require(0<len(targets)<=policy['maxBatch']<=5, 'invalid count')
    repo = get('pulls/'+str(targets[0]))['base']['repo']
    require(repo['full_name']==REPO and repo['id']==1437261395, 'wrong repository')
    def ancestor(old,new):
        return old==new or get('compare/'+old+'...'+new)['merge_base_commit']['sha']==old
    for n in targets:
        require(n in pre['closurePreflight'] and n not in policy['retired'], 'stale selection')
        receipt = next(r for r in ledger if r['number']==n)
        require(receipt.get('freezeApproved') is True, 'no freeze approval')
        verify_candidate(REPO,receipt,head,live,get,ancestor)
        pr = get('pulls/'+str(n))
        assert_identity(REPO,pr,receipt,'open')
        branch = pr['head']['ref']
        require(safe_ref(branch) and not pr['draft'], 'unsafe ref or draft')
        require(sum(p['state']=='open' and p['head']['ref']==branch for p in prs)==1, 'shared branch')
        b = get('branches/'+quote(branch,safe=''))
        require(b['name']==branch and b['commit']['sha']==receipt['head'] and
                b['protected'] is False, 'changed or already protected')
        assert_main(get,head)
        print('Create lock for',n,branch,receipt['head'],flush=True)
        create_lock(repo['node_id'],branch)
        assert_frozen(get,branch,receipt['head'])
        assert_identity(REPO,get('pulls/'+str(n)),receipt,'open')
        print('Confirmed lock for',n,'pending next independent closure preflight')


if __name__=='__main__':
    main()
