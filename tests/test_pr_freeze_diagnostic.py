"""The protected branch job must fail closed and log only safe diagnostics."""
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import pr_freeze as freeze
from pr_close_batch import CloseBlocked


class GraphQLResponse(io.BytesIO):
    headers = {'X-GitHub-Request-Id': 'A12B:34CD:5678:DEFA'}

    def __init__(self, payload):
        super().__init__(json.dumps(payload).encode())


class FreezeDiagnostic(unittest.TestCase):
    branch = 'research/example'

    def call(self, response=None, error=None):
        with patch.dict(freeze.os.environ, {'FREEZE_TOKEN': 'fixture-private-token'}), \
             patch.object(freeze, 'urlopen', return_value=GraphQLResponse(response), side_effect=error):
            return freeze.create_lock('fixture-node-id', self.branch)

    def test_limited_provider_response_is_distinguishable_without_echoing_raw_text(self):
        with self.assertRaisesRegex(CloseBlocked, r'github_reason=RULE_CAPACITY_LIMIT') as caught:
            self.call({'data': {'createBranchProtectionRule': None},
                       'errors': [{'type': 'UNPROCESSABLE',
                                   'message': 'Maximum number of branch protection rules reached: fixture-private-token'}]})
        self.assertIn('request_id=A12B:34CD:5678:DEFA', str(caught.exception))
        self.assertNotIn('fixture-private-token', str(caught.exception))

    def test_unknown_provider_text_is_not_written_to_exception(self):
        with self.assertRaisesRegex(CloseBlocked, r'github_reason=UNCLASSIFIED_GRAPHQL_ERROR') as caught:
            self.call({'errors': [{'type': 'unknown-fixture-private-token',
                                   'message': 'unknown-fixture-private-token'}]})
        self.assertNotIn('unknown-fixture-private-token', str(caught.exception))

    def test_http_refusal_keeps_lock_unconfirmed(self):
        e = HTTPError('https://api.github.com/graphql', 403, 'private', {
            'X-GitHub-Request-Id': 'AA:BB:CC:DD'
        }, None)
        with self.assertRaisesRegex(CloseBlocked, r'github_reason=HTTP_ACCESS_DENIED .*request_id=AA:BB:CC:DD'):
            self.call(error=e)

    def test_wrong_lock_and_wrong_branch_are_both_rejected(self):
        for rule in [{'pattern': self.branch, 'lockBranch': False},
                     {'pattern': 'research/other', 'lockBranch': True}]:
            with self.subTest(rule=rule):
                with self.assertRaisesRegex(CloseBlocked, r'github_reason=LOCK_RESPONSE_MISMATCH'):
                    self.call({'data': {'createBranchProtectionRule': {'branchProtectionRule': rule}}})

    def test_exact_existing_success_contract_is_unchanged(self):
        self.assertIsNone(self.call({'data': {'createBranchProtectionRule': {
            'branchProtectionRule': {'pattern': self.branch, 'lockBranch': True}}}}))


if __name__ == '__main__':
    unittest.main()
