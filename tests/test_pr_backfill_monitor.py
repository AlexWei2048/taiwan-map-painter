from datetime import datetime, timedelta, timezone
import sys, unittest, tempfile, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from pr_backfill_monitor import batches, append_inventory, queue_delta, recent, QUEUES

class MonitorTests(unittest.TestCase):
    def batch(self,n=30,slot=0):
        data=[dict(number=i,head=dict(sha='a'*40),draft=i==1) for i in range(1,n+1)]
        ledger={3:dict(head='b'*40),4:dict(head='a'*40)}
        hints=[dict(number=i,head='a'*40,status='review_required' if i!=5 else 'unavailable',
                    evidenceComplete=i%2==0) for i in range(1,n+1)]
        hints[5]['head']='c'*40
        return batches(data,ledger,dict(reasons=[dict(number=4,reason='partial_scope_remaining')]),hints,[2],slot)
    def test_separation(self):
        x=self.batch()
        self.assertFalse(x['safeForMutation'])
        self.assertEqual(len(x['firstReview']),8)
        self.assertEqual(len(x['screen']),20)
        self.assertEqual(len(set(i['number'] for i in x['screen'])),20)
        self.assertFalse({1,2,5,6}&{i['number'] for i in x['screen']})
        self.assertEqual(x['counts']['changed_head'],1)
        self.assertEqual(x['counts']['partial_scope_remaining'],1)
    def test_repeat_and_rotation(self):
        self.assertEqual(self.batch(),self.batch())
        self.assertNotEqual(self.batch()['firstReview'],self.batch(slot=1)['firstReview'])
        self.assertEqual(self.batch(6)['screen'][0]['lane'],'scope')
    def test_key_churn(self):
        out=queue_delta({'a':['n'],'b':['k']},{'a':['o']})
        self.assertEqual(out['a'],dict(added=['n'],removed=['o'],count=1))
        self.assertIsNone(out['b']['removed'])
    def test_recent(self):
        now=datetime.now(timezone.utc)
        stamp=(now-timedelta(minutes=12)).isoformat()
        rows=[dict(state='closed',merged_at=stamp,closed_at=stamp),
              dict(state='closed',created_at=stamp,closed_at=stamp)]
        self.assertEqual(recent(rows,now),dict(created=1,merged=1,closedUnmerged=1))
    def test_round_trip_and_bad_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            f=Path(tmp)
            for q,name,rows,k in QUEUES:
                (f/(name+'.json')).write_text(json.dumps({rows:[{k:'a'}],'taskCount':1,'discovery':[],'discoveryCount':0}))
            (f/'village-evaluation.json').write_text('{"summary":{"errors":0}}')
            s={}
            a=append_inventory(s,{},[],f,f/'out.md')
            self.assertIsNone(a['changes']['regular']['added'])
            a['flatSince']=(datetime.now(timezone.utc)-timedelta(hours=4)).isoformat()
            self.assertEqual(append_inventory({},s,[],f)['advisory'],'check_data_priority')
            (f/'backfill-task-library.json').write_text('{"records":[{"taskId":"a"},{"taskId":"a"}],"taskCount":2}')
            with self.assertRaises(ValueError):append_inventory({},s,[],f)

if __name__=='__main__':unittest.main()
