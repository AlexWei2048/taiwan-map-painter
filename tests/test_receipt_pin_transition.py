"""Regression unit tests for read-only transition guard."""
import copy, importlib.util, pathlib, unittest
p=pathlib.Path(__file__).resolve().parents[1]/'scripts/check_receipt_pin_transition.py'
spec=importlib.util.spec_from_file_location('guard',p);guard=importlib.util.module_from_spec(spec);spec.loader.exec_module(guard)
def receipt(num=1,blob='a'):
 return {'number':num,'scope':'data','head':'h','taskKeys':['k'],'remaining':['r'],'closureApproved':False,'freezeApproved':False,'dependencies':[{'path':'x','blob':blob}]}
class TestReceiptPinTransition(unittest.TestCase):
 def test_unexplained_pin_drift_rejected(self):
  r=receipt();v=guard.validate('base','candidate',[r],[copy.deepcopy(r)],{'x':'a'},{'x':'b'},[])
  self.assertTrue(v['errors']);self.assertEqual(v['newlyStale'],[(1,'data')])
 def test_exact_reanchor_and_new_scope_allowed(self):
  r=receipt();n=copy.deepcopy(r);n['dependencies'][0]['blob']='b';extra=receipt(2,'b')
  self.assertFalse(guard.validate('b','c',[r],[n,extra],{'x':'a'},{'x':'b'},[])['errors'])
 def test_hold_requires_exact_digest_and_pin_detail(self):
  r=receipt();h={'number':1,'scope':'data','originalReceiptSha256':guard.digest(r),'changedPins':[{'path':'x','expected':'a','actual':'b'}],'reason':'scope held for source evidence','reviewProof':'reports/research-handoffs/review.json'}
  self.assertFalse(guard.validate('b','c',[r],[copy.deepcopy(r)],{'x':'a'},{'x':'b'},[h])['errors'])
  h['changedPins'][0]['actual']='c';self.assertTrue(guard.validate('b','c',[r],[copy.deepcopy(r)],{'x':'a'},{'x':'b'},[h])['errors'])
 def test_old_stale_original_preservation(self):
  r=receipt(blob='z');n=copy.deepcopy(r);n['dependencies'][0]['blob']='b'
  self.assertTrue(guard.validate('b','c',[r],[n],{'x':'a'},{'x':'b'},[])['errors'])
  self.assertFalse(guard.validate('b','c',[r],[copy.deepcopy(r)],{'x':'a'},{'x':'b'},[])['errors'])
 def test_scope_deletion_or_flags_change_rejected(self):
  r=receipt();n=copy.deepcopy(r);n['closureApproved']=True
  self.assertTrue(guard.validate('b','c',[r],[],{'x':'a'},{'x':'a'},[])['errors'])
  self.assertTrue(guard.validate('b','c',[r],[n],{'x':'a'},{'x':'a'},[])['errors'])
 def test_remaining_requires_replay(self):
  r=receipt();n=copy.deepcopy(r);n['remaining']=[]
  self.assertTrue(guard.validate('b','c',[r],[n],{'x':'a'},{'x':'a'},[])['errors'])
  n['review']={'latestRemainingReplay':{'keys':['r'],'verified':True}}
  self.assertFalse(guard.validate('b','c',[r],[n],{'x':'a'},{'x':'a'},[])['errors'])
if __name__=='__main__':unittest.main()
