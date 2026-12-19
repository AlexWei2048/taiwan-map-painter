"""Read-only triage. Nothing produced here is an acceptance or closure input."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import re

QUEUES = (
    ('regular', 'backfill-task-library', 'records', 'taskId'),
    ('by-election', 'by-election-backfill-queue', 'records', 'taskId'),
    ('village-regular', 'village-backfill-queue', 'tasks', 'id'),
    ('village-by-election', 'village-by-election-queue', 'tasks', 'id'),
)


def scan_reports(folder):
    result = {}
    for queue, name, data_key, key in QUEUES:
        source = json.loads((Path(folder)/(name+'.json')).read_text(encoding='utf-8'))
        rows = source[data_key]
        ids = sorted(r[key] for r in rows)
        if len(ids) != source['taskCount'] or len(ids) != len(set(ids)) or not all(ids):
            raise ValueError('invalid task keys: '+queue)
        result[queue] = ids
        if queue == 'village-regular':
            discovery = sorted(r['id'] for r in source['discovery'])
            if len(discovery) != source['discoveryCount'] or len(set(discovery)) != len(discovery):
                raise ValueError('invalid discovery')
            result['discovery'] = discovery
    return result


def queue_delta(current, previous):
    out = {}
    for queue, keys in current.items():
        old = previous.get(queue)
        out[queue] = dict(count=len(keys), added=None, removed=None)
        if isinstance(old, list) and len(old) == len(set(old)):
            out[queue].update(added=sorted(set(keys)-set(old)), removed=sorted(set(old)-set(keys)))
    return out


def recent(rows, now):
    since = now - timedelta(hours=24)
    def within(stamp):
        return bool(stamp) and since < datetime.fromisoformat(stamp.replace('Z', '+00:00')) <= now
    return dict(created=sum(within(p.get('created_at')) for p in rows),
                merged=sum(within(p.get('merged_at')) for p in rows),
                closedUnmerged=sum(p['state']=='closed' and not p.get('merged_at')
                                   and within(p.get('closed_at')) for p in rows))


def batches(research, ledger, review, queue, approved, slot):
    """Separate archive hints from gaps, drafts, changed heads and stale approvals."""
    reasons = {r['number']:r['reason'] for r in review['reasons']}
    checked = {item['number']:item for item in queue}
    counts, work = Counter(), []
    for p in sorted(research, key=lambda x:x['number']):
        n, head = p['number'], p['head']['sha']
        if not re.fullmatch('[0-9a-f]{40}', head):
            raise ValueError('invalid head')
        record, hint = ledger.get(n), checked.get(n)
        if p.get('draft'):
            category = 'draft'
        elif n in approved:
            category = 'guarded_preflight'
        elif not record:
            category = 'missing_receipt'
        elif record.get('head') != head:
            category = 'changed_head'
        elif n in reasons:
            category = reasons[n]
        else:
            category = 'approval_review'
        counts[category] += 1
        if category in ('draft','guarded_preflight') or not hint or hint.get('head') != head:
            continue
        if hint['status'] in ('incomplete_file_list','changed_during_scan','unavailable'):
            continue
        lane = 'scope' if category in ('changed_head','partial_scope_remaining') else (
            'receipt' if hint.get('evidenceComplete') else 'data')
        work.append(dict(number=n, head=head, reason=category, lane=lane))
    # Rotate each lane inside the existing 40-PR window. Reserve review time
    # even when a recurring archive backlog would otherwise dominate the list.
    buckets = {}
    for lane in ('data','receipt','scope'):
        items = [x for x in work if x['lane']==lane]
        offset = slot % max(1,len(items))
        buckets[lane] = items[offset:]+items[:offset]
    picked = []
    while any(buckets.values()) and len(picked)<20:
        for lane in ('data','receipt','data','scope','data','receipt','data','data','receipt','data'):
            if buckets[lane] and len(picked)<20:
                picked.append(buckets[lane].pop(0))
    return dict(counts=dict(counts),screen=picked,firstReview=picked[:8],safeForMutation=False)


def append_inventory(snapshot, previous, rows, folder, summary=None):
    current = scan_reports(folder)
    old = previous.get('backfillMonitor', {})
    changes = queue_delta(current, old.get('keys',{}))
    measures = json.loads((Path(folder)/'village-evaluation.json').read_text(encoding='utf-8'))['summary']
    if measures.get('errors') != 0:
        raise ValueError('village audit failed')
    selected = {k:v for k,v in measures.items() if type(v) is int and k!='errors'}
    same = (all(d['added']==[] and d['removed']==[] for d in changes.values())
            and selected==old.get('metrics'))
    now = datetime.now(timezone.utc)
    unchanged = old.get('flatSince',previous.get('asOf')) if same else None
    minutes = 0
    if unchanged:
        minutes = max(0,int((now-datetime.fromisoformat(unchanged)).total_seconds()/60))
    alert = 'check_data_priority' if minutes>=180 else 'rotate_batch' if minutes>=60 else None
    activity = recent(rows,now)
    progress = dict(keys=current, changes=changes, metrics=selected, last24h=activity,
                    comparedWith=previous.get('baselineMain'), flatSince=unchanged or now.isoformat(),
                    unchangedMinutes=minutes, advisory=alert, safeForMutation=False)
    snapshot['backfillMonitor'] = progress
    if summary:
        with open(summary,'a',encoding='utf-8') as out:
            print('## 四队列与待查范围\n\n队列 | 现存 | 新键 | 移除键\n---|---:|---:|---:',file=out)
            for k,d in changes.items():
                nums = ['—' if d[f] is None else str(len(d[f])) for f in ('added','removed')]
                print(k,d['count'],*nums,sep=' | ',file=out)
            print('\n24 h PR',activity,'\n\n键移除不表示验收。分项计数不代表线上新增，重开的 PR 按当前状态列示。',file=out)
            print('\n所监测的任务键和村里统计持平分钟数',minutes,file=out)
    if alert:
        print('::warning::Backfill counters flat for',minutes,'minutes. Check other real gains before switching batches.',alert)
    return progress
