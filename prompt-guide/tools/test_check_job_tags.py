import io
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_job_tags as c  # noqa: E402


class T(unittest.TestCase):
    def test_parse_weights(self):
        items = c.parse("1girl, 1.2::red hair, blue eyes::, -5::unfinished::, 2::artist:foo::")
        self.assertEqual([t for t, _ in items], ["1girl", "red hair", "blue eyes", "unfinished", "artist:foo"])
        self.assertEqual([w for _, w in items], [None, 1.2, 1.2, -5.0, 2.0])

    def test_norm(self):
        self.assertEqual(c.norm("Long_Hair "), "long hair")

    def test_order(self):
        first, stray = c.check_order(c.parse("1girl, artist:a, year 2024, smile"))
        self.assertEqual(stray, ["smile"])
        _, stray = c.check_order(c.parse("1girl, 2::artist:a::, year 2025, -5::unfinished::"))
        self.assertEqual(stray, [])

    def test_main_advisory(self):
        import json, tempfile
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
            json.dump({"id": "t", "prompt": "1girl, zzzqqq, artist:a", "negative": "lowres"}, f)
        out = io.StringIO()
        self.assertEqual(c.main(["x", f.name], out), 0)
        os.unlink(f.name)
        self.assertIn("zzzqqq", out.getvalue())
        self.assertEqual(c.main(["x"], io.StringIO()), 0)


if __name__ == "__main__":
    unittest.main()
