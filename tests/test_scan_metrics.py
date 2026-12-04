"""Capture and startup timing telemetry: what a browser row becomes in the table.

The payload is untrusted browser input, so what is under test is the shaping —
range-checked durations, trimmed text — and that the summary groups by device
without averaging a page load into a capture.
"""
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from services import scan_metrics


class ScanMetrics(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.db = str(Path(self._tmp.name) / "test.db")

    def tearDown(self):
        self._tmp.cleanup()

    def row(self, **payload):
        """Record one payload and read back the row it became."""
        row_id = scan_metrics.record(self.db, payload)
        conn = sqlite3.connect(self.db)
        conn.row_factory = sqlite3.Row
        try:
            return dict(conn.execute(
                "SELECT * FROM scan_metrics WHERE id = ?", (row_id,)).fetchone())
        finally:
            conn.close()

    def test_a_capture_keeps_its_stages(self):
        row = self.row(device="iPad · iOS", device_class="tablet", browser="Safari 17",
                       total_ms=1840.4, detect_ms=520, crop_ms=260, hash_ms=90,
                       gate_ms=None, cloud_ms=None, frames=3, video="1280x720")
        self.assertEqual(row["device_class"], "tablet")
        self.assertEqual(row["total_ms"], 1840.4)
        self.assertEqual(row["detect_ms"], 520.0)
        self.assertEqual(row["frames"], 3)
        self.assertEqual(row["video"], "1280x720")
        self.assertIsNone(row["gate_ms"])

    def test_a_duration_that_is_not_a_measurement_is_dropped(self):
        # A wall-clock stamp, a negative, a NaN and a typo are not durations;
        # only the one real number survives.
        row = self.row(total_ms="not a number", detect_ms=-5, crop_ms=float("nan"),
                       hash_ms=10 ** 9, cloud_ms="120")
        self.assertIsNone(row["total_ms"])
        self.assertIsNone(row["detect_ms"])
        self.assertIsNone(row["crop_ms"])
        self.assertIsNone(row["hash_ms"])
        self.assertEqual(row["cloud_ms"], 120.0)

    def test_durations_are_rounded_to_a_tenth(self):
        self.assertEqual(self.row(detect_ms=12.34567)["detect_ms"], 12.3)

    def test_long_text_is_trimmed(self):
        row = self.row(device="x" * 500, user_agent="y" * 1000)
        self.assertEqual(len(row["device"]), 120)
        self.assertEqual(len(row["user_agent"]), 400)

    def test_the_hash_gate_decision_is_kept_with_the_capture(self):
        row = self.row(top_sim=88.57, lead=3.81, gate_used=0)
        self.assertEqual(row["top_sim"], 88.6)
        self.assertEqual(row["lead"], 3.8)
        self.assertEqual(row["gate_used"], 0)
        # Numbers outside their range are dropped, not stored as measurements.
        row = self.row(top_sim=101, lead=-1, gate_used=2)
        self.assertIsNone(row["top_sim"])
        self.assertIsNone(row["lead"])
        self.assertIsNone(row["gate_used"])

    def test_the_gate_rate_is_summarised_from_hash_rows(self):
        # Only captures that got a hash answer can say whether the threshold
        # paid the gate; a frame with no hash is not a zero-similarity capture.
        scan_metrics.record(self.db, {"outcome": "match", "top_sim": 88.6,
                                      "lead": 3.8, "gate_used": 0})
        scan_metrics.record(self.db, {"outcome": "match", "top_sim": 84.9,
                                      "lead": 1.9, "gate_used": 1})
        scan_metrics.record(self.db, {"outcome": "no_card", "top_sim": 79.0,
                                      "gate_used": 1})
        scan_metrics.record(self.db, {"outcome": "no_card"})

        data = scan_metrics.summary(self.db)
        self.assertEqual(data["gate"], {"rows": 3, "gated": 2,
                                        "accepted": 2, "accepted_gated": 1})

    def test_summary_groups_by_device(self):
        for total in (100, 200, 300, 400):
            scan_metrics.record(self.db, {
                "device": "iPad · iOS", "device_class": "tablet",
                "browser": "Safari 17", "total_ms": total, "outcome": "match",
                "hardware_concurrency": 4, "device_memory": 4,
            })
        scan_metrics.record(self.db, {
            "device": "Laptop · Windows", "device_class": "desktop",
            "browser": "Chrome 128", "total_ms": 40, "outcome": "match",
        })

        data = scan_metrics.summary(self.db, days=7)
        self.assertEqual(data["captures"], 5)
        by_device = {d["device"]: d for d in data["devices"]}
        tablet = by_device["iPad · iOS"]
        self.assertEqual(tablet["rows"], 4)
        self.assertEqual(tablet["outcomes"], {"match": 4})
        self.assertEqual(tablet["cores_p50"], 4.0)
        self.assertEqual(tablet["memory_p50"], 4.0)
        self.assertEqual(tablet["stages"]["total_ms"]["p50"], 250.0)
        self.assertEqual(tablet["stages"]["total_ms"]["p90"], 370.0)
        self.assertEqual(tablet["stages"]["total_ms"]["max"], 400.0)
        self.assertEqual(by_device["Laptop · Windows"]["stages"]["total_ms"]["p50"], 40.0)
        self.assertEqual(data["slowest"][0]["total_ms"], 400.0)

    def test_stages_absent_from_a_capture_report_no_median(self):
        # A local match never calls the server, so `cloud_ms` has no value: the
        # summary must say so instead of averaging it in as zero.
        scan_metrics.record(self.db, {"device": "iPad · iOS", "total_ms": 200,
                                      "detect_ms": 50})
        stats = scan_metrics.summary(self.db)["devices"][0]["stages"]["cloud_ms"]
        self.assertIsNone(stats["p50"])
        self.assertEqual(stats["n"], 0)

    def test_a_gate_with_no_split_is_not_a_zero_ms_stage(self):
        # A gate request that never answered records no net/server split. It
        # still paid the gate, so it belongs in the gate total and nowhere in
        # the two stages it could not measure — zeros there read as a 0 ms gate.
        scan_metrics.record(self.db, {
            "device": "iPad · iOS", "device_class": "tablet",
            "browser": "Safari 17", "outcome": "no_card", "total_ms": 5200,
            "top_sim": 80.0, "gate_used": 1,
            "gate_ms": 4800, "gate_encode_ms": 40, "gate_upload_ms": 4700,
            "gate_parse_ms": 0, "gate_net_ms": None, "gate_server_ms": None,
        })

        group = scan_metrics.summary(self.db)["gate_devices"][0]
        self.assertEqual(group["rows"], 1)
        self.assertEqual(group["stages"]["gate_ms"]["p50"], 4800.0)
        self.assertEqual(group["stages"]["gate_upload_ms"]["p50"], 4700.0)
        for stage in ("gate_net_ms", "gate_server_ms"):
            self.assertEqual(group["stages"][stage]["n"], 0, stage)
            self.assertIsNone(group["stages"][stage]["p50"], stage)

    def test_the_gate_medians_only_count_captures_that_paid_the_gate(self):
        # A capture that skipped the gate records zeros, and one that never
        # reached it records nothing at all. Counting either as a gate
        # measurement drags the median toward zero — on the device where half
        # the captures went local, that reads "no gate" while the gate is 7 s.
        paid = {"device": "iPad · iOS", "device_class": "tablet",
                "browser": "Safari 17", "outcome": "match", "total_ms": 9000,
                "top_sim": 80.0, "gate_used": 1,
                "gate_ms": 7000, "gate_encode_ms": 120,
                "gate_upload_ms": 6900, "gate_net_ms": 6805,
                "gate_server_ms": 95, "gate_parse_ms": 12}
        skipped = {"device": "iPad · iOS", "device_class": "tablet",
                   "browser": "Safari 17", "outcome": "match", "total_ms": 500,
                   "top_sim": 95.0, "gate_used": 0,
                   "gate_ms": 0, "gate_encode_ms": 0, "gate_upload_ms": 0,
                   "gate_net_ms": 0, "gate_server_ms": 0, "gate_parse_ms": 0}
        # Stopped before the gate: no hash answer, so no gate decision at all.
        unknown = {"device": "iPad · iOS", "device_class": "tablet",
                   "browser": "Safari 17", "outcome": "error", "total_ms": 400}
        for payload in (paid, skipped, unknown):
            scan_metrics.record(self.db, payload)

        data = scan_metrics.summary(self.db, days=7)
        self.assertEqual(data["captures"], 3)

        # Only the gated capture is a gate measurement.
        self.assertEqual(len(data["gate_devices"]), 1)
        group = data["gate_devices"][0]
        self.assertEqual(group["rows"], 1)
        for stage in scan_metrics.GATE_STAGES:
            self.assertEqual(group["stages"][stage]["n"], 1, stage)
        self.assertEqual(group["stages"]["gate_ms"]["p50"], 7000.0)
        self.assertEqual(group["stages"]["gate_ms"]["max"], 7000.0)
        self.assertEqual(group["stages"]["gate_net_ms"]["p50"], 6805.0)

        # The general per-device grouping takes gate_ms from every capture that
        # recorded one, so the skipped zero halves the median to 3500 ms here;
        # that is why the report no longer takes its gate line from it.
        general = data["devices"][0]["stages"]["gate_ms"]
        self.assertEqual(general["n"], 2)
        self.assertEqual(general["p50"], 3500.0)

        # The report branches on gate_used: 1 gets the split, 0 says skipped,
        # and a missing value stays missing rather than reading as skipped.
        self.assertEqual([row["gate_used"] for row in data["slowest"]],
                         [1, 0, None])

    def test_startup_rows_are_kept_apart_from_captures(self):
        # A page load and a capture have no stages in common but total_ms, so
        # averaging them together would describe neither.
        scan_metrics.record(self.db, {
            "kind": "startup", "device": "iPad · iOS", "device_class": "tablet",
            "browser": "Safari 17", "outcome": "ready",
            "boot_ms": 900, "modules_ms": 120, "index_fetch_ms": 1500,
            "json_parse_ms": 620, "index_ms": 380, "model_ms": 2100,
            "total_ms": 5600, "bytes": 12 * 1024 * 1024,
        })
        scan_metrics.record(self.db, {
            "device": "iPad · iOS", "device_class": "tablet",
            "browser": "Safari 17", "total_ms": 300, "detect_ms": 120,
            "outcome": "match",
        })

        data = scan_metrics.summary(self.db)
        self.assertEqual(data["captures"], 1)
        self.assertEqual(data["startups"], 1)
        # The capture table never sees the 5600 ms page load.
        self.assertEqual(data["devices"][0]["stages"]["total_ms"]["p50"], 300.0)
        startup = data["startup_devices"][0]
        self.assertEqual(startup["rows"], 1)
        self.assertEqual(startup["stages"]["json_parse_ms"]["p50"], 620.0)
        self.assertEqual(startup["stages"]["model_ms"]["p50"], 2100.0)
        self.assertEqual(startup["stages"]["total_ms"]["p50"], 5600.0)
        self.assertEqual(startup["bytes_p50"], float(12 * 1024 * 1024))
        self.assertNotIn("detect_ms", startup["stages"])
        self.assertEqual(data["slowest_startups"][0]["total_ms"], 5600.0)

    def test_the_renamed_transfer_column_keeps_its_rows(self):
        # A database written before the rename calls the transfer json_fetch_ms.
        # Renaming has to carry the rows already measured under that name.
        conn = sqlite3.connect(self.db)
        conn.execute(
            "CREATE TABLE scan_metrics (id INTEGER PRIMARY KEY AUTOINCREMENT,"
            " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, kind TEXT,"
            " device TEXT, json_fetch_ms REAL, total_ms REAL)"
        )
        conn.execute("INSERT INTO scan_metrics (kind, device, json_fetch_ms, total_ms)"
                     " VALUES ('startup', 'iPad · iOS', 1500, 5600)")
        conn.commit()
        conn.close()

        self.row(kind="startup", device="iPad · iOS", index_fetch_ms=900, total_ms=5600)
        conn = sqlite3.connect(self.db)
        conn.row_factory = sqlite3.Row
        try:
            columns = {r[1] for r in conn.execute("PRAGMA table_info(scan_metrics)")}
            old_row = conn.execute(
                "SELECT index_fetch_ms FROM scan_metrics WHERE id = 1").fetchone()
        finally:
            conn.close()
        self.assertNotIn("json_fetch_ms", columns)
        self.assertEqual(old_row["index_fetch_ms"], 1500.0)

    def test_a_rename_survives_sqlite_that_cannot_rename(self):
        # SQLite before 3.25 has no RENAME COLUMN; the fallback has to copy the
        # values rather than fail, or telemetry breaks on that host.
        conn = sqlite3.connect(self.db)
        conn.execute(
            "CREATE TABLE scan_metrics (id INTEGER PRIMARY KEY AUTOINCREMENT,"
            " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, kind TEXT,"
            " json_fetch_ms REAL)"
        )
        conn.execute("INSERT INTO scan_metrics (kind, json_fetch_ms)"
                     " VALUES ('startup', 1500)")
        conn.commit()
        conn.close()

        with mock.patch.object(scan_metrics, "_rename_column",
                               side_effect=sqlite3.OperationalError('near "COLUMN": syntax error')):
            row = self.row(kind="startup", index_fetch_ms=900)

        self.assertEqual(row["index_fetch_ms"], 900.0)
        conn = sqlite3.connect(self.db)
        try:
            copied = conn.execute(
                "SELECT index_fetch_ms FROM scan_metrics WHERE id = 1").fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(copied, 1500.0)

    def test_a_kind_it_does_not_know_is_a_capture(self):
        self.assertEqual(self.row(kind="nonsense", total_ms=10)["kind"], "capture")

    def test_a_database_from_before_startup_rows_is_migrated(self):
        # The table shipped a revision earlier; CREATE TABLE IF NOT EXISTS skips
        # the new columns, so the migration has to add them.
        conn = sqlite3.connect(self.db)
        conn.execute(
            "CREATE TABLE scan_metrics (id INTEGER PRIMARY KEY AUTOINCREMENT,"
            " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, device TEXT, total_ms REAL)"
        )
        conn.commit()
        conn.close()

        row = self.row(kind="startup", device="iPad · iOS", boot_ms=900, total_ms=5600)
        self.assertEqual(row["kind"], "startup")
        self.assertEqual(row["boot_ms"], 900.0)
        self.assertEqual(row["device"], "iPad · iOS")

    def test_summary_of_an_empty_table_is_empty_not_an_error(self):
        data = scan_metrics.summary(self.db)
        self.assertEqual(data["captures"], 0)
        self.assertEqual(data["devices"], [])
        self.assertEqual(data["startups"], 0)
        self.assertEqual(data["startup_devices"], [])
        self.assertEqual(data["slowest"], [])
        self.assertEqual(data["slowest_startups"], [])

    def test_rows_outside_the_window_are_excluded(self):
        scan_metrics.record(self.db, {"device": "iPad · iOS", "total_ms": 200})
        conn = sqlite3.connect(self.db)
        try:
            conn.execute("UPDATE scan_metrics SET created_at = datetime('now', '-30 days')")
            conn.commit()
        finally:
            conn.close()
        self.assertEqual(scan_metrics.summary(self.db, days=7)["captures"], 0)
        self.assertEqual(scan_metrics.summary(self.db, days=60)["captures"], 1)


if __name__ == "__main__":
    unittest.main()
