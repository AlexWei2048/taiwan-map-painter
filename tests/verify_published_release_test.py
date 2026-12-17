import hashlib
import importlib.util
import io
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("release_verify", ROOT / "scripts/verify_published_release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

PRODUCTION = "sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json"
RESEARCH = "sources/history-expansion/research/1996-assembly-taipei-county-original-towns/source.json"

class ReleaseVerificationTest(unittest.TestCase):
    def test_always_verifies_runtime_assembly_source_but_not_research_tree(self):
        self.assertIn(PRODUCTION, release.ALWAYS)
        self.assertTrue(release.public(PRODUCTION))
        self.assertNotIn(RESEARCH, release.ALWAYS)
        self.assertFalse(release.public(RESEARCH))
        self.assertFalse(release.public("sources/history-expansion/unreviewed.json"))
        self.assertTrue(release.public("assets/village-elections/manifest.json"))

    def test_http_success_does_not_accept_stale_ballot_accounting(self):
        current = b'{"issued_not_cast":2,"issued_ballots":62909}'
        stale = b'{}'
        pin = hashlib.sha256(current).hexdigest()
        with patch.object(release.urllib.request, "urlopen", side_effect=[io.BytesIO(stale), io.BytesIO(current)]) as request:
            self.assertEqual(release.verify((PRODUCTION, pin), "fixed-head", 1), (PRODUCTION, "sha256 mismatch"))
            self.assertIsNone(release.verify((PRODUCTION, pin), "fixed-head", 2))
        self.assertTrue(request.call_args.args[0].full_url.endswith(PRODUCTION + "?release=fixed-head&attempt=2"))

if __name__ == "__main__":
    unittest.main()
