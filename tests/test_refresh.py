#!/usr/bin/env python3
import json
import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import refresh_rates as rr  # noqa: E402


class RefreshValidationTests(unittest.TestCase):
    def test_plausible_bands(self):
        self.assertTrue(rr.plausible_rate("USD", 606.35))
        self.assertTrue(rr.plausible_rate("EUR", 655.96))
        self.assertFalse(rr.plausible_rate("USD", 12))
        self.assertFalse(rr.plausible_rate("EUR", 12))
        self.assertTrue(rr.plausible_receive(500, 303175, 606.35))
        self.assertFalse(rr.plausible_receive(500, 1000, 606.35))
        self.assertTrue(rr.plausible_fee(0.99, 500))
        self.assertFalse(rr.plausible_fee(-1, 500))

    def test_failed_provider_keeps_previous_quote_and_marks_stale(self):
        snapshot = json.loads((ROOT / "data" / "providers.json").read_text())
        previous = snapshot["checkedAt"]
        remitly = next(p for p in snapshot["providers"] if p["id"] == "remitly")
        old_rate = remitly["quotes"]["USD"]["standard"]["rate"]
        rr.mark_stale(remitly, [], "fixture failure")
        self.assertTrue(remitly["stale"])
        self.assertEqual(remitly["quotes"]["USD"]["standard"]["rate"], old_rate)
        self.assertEqual(snapshot["checkedAt"], previous)

    def test_labels_include_eastern_time(self):
        from datetime import datetime, timezone
        labels = rr.labels_for(datetime(2026, 12, 27, 23, 44, 1, tzinfo=timezone.utc))
        self.assertIn("18:44 ET", labels["fr"])
        self.assertIn("6:44 PM ET", labels["en"])


if __name__ == "__main__":
    unittest.main()
