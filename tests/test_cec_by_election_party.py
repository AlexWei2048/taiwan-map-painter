"""Regression coverage for CEC by-election party-field semantics."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "builder", Path(__file__).resolve().parents[1] / "scripts/build_history_by_elections.py"
)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class OfficialPartyTest(unittest.TestCase):
    def test_present_blank_is_independent(self):
        for value in ("", "  ", "\u3000", None):
            with self.subTest(value=value):
                self.assertEqual(builder.official_party({"party_name": value}), "無黨籍")

    def test_missing_column_is_unknown(self):
        self.assertEqual(builder.official_party({}), "政党资料缺失")

    def test_nonempty_party_is_preserved(self):
        for value in ("中國國民黨", "民主進步黨", "無黨籍及未經政黨推薦", "政党资料缺失"):
            self.assertEqual(builder.official_party({"party_name": value}), value)

    def test_candidate_parser_uses_official_rule(self):
        row = dict(cand_no=1, cand_name="測試", cand_sex="1", party_name="",
                   ticket_num=100, is_victor="*", is_current="N")
        self.assertEqual(builder.votes(row)["party"], "無黨籍")
        del row["party_name"]
        self.assertEqual(builder.votes(row)["party"], "政党资料缺失")


if __name__ == "__main__":
    unittest.main()
