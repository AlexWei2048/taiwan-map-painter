import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import collaboration_v2 as c

CHECKS=dict(readyIntakeClear=True, feedbackClear=True, residualsTracked=True, policyAllows=True)
def phase(n,ready, previous='stop_new',checks=CHECKS,**kw):
    context=dict(main='a'*40,observedMain='a'*40,paginationComplete=True,
                 openResearch=n,ready=ready,previousMode=previous,resumeChecks=checks)
    return c.work_phase(dict(context,**kw))

class WorkPhaseTests(unittest.TestCase):
    def test_resume_only_below_both_strict_thresholds(self):
        self.assertEqual(phase(9,4)['mode'],'replenish')
        self.assertEqual(phase(10,4)['mode'],'stop_new')
        self.assertEqual(phase(9,5)['mode'],'stop_new')

    def test_resume_checks_are_individually_required(self):
        for key in CHECKS:
            with self.subTest(key=key):
                self.assertEqual(phase(2,1,checks=dict(CHECKS,**{key:False}))['mode'],'stop_new')
                self.assertFalse(phase(2,1,checks={})['routineResearchEligible'])

    def test_actual_open_research_not_all_prs(self):
        self.assertEqual(phase(126,None)['mode'],'stop_new')
        self.assertEqual(phase(50,0,'replenish')['mode'],'stop_new')

    def test_replenish_continues_acceptance_and_prioritizes_backlog(self):
        self.assertTrue(phase(0,0)['acceptanceContinues'])
        self.assertTrue(phase(0,0)['routineResearchEligible'])
        self.assertEqual(phase(20,3,'replenish')['mode'],'drain')
        self.assertEqual(phase(49,3,'drain')['mode'],'drain')

    def test_stale_or_incomplete_inputs_never_enable_routine_research(self):
        for extra in ({'paginationComplete':False},{'observedMain':'b'*40}):
            self.assertFalse(phase(9,4,**extra)['routineResearchEligible'])
        for ready in (None,-1,True):
            self.assertFalse(phase(9,ready)['routineResearchEligible'])
        self.assertFalse(phase(2,1,checks=dict(CHECKS,policyAllows=False))['safeForMutation'])

if __name__=='__main__':
    unittest.main()
