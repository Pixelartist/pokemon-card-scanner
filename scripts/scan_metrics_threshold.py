#!/usr/bin/env python3
"""Sweep MIN_TRUSTED_SIM over the gate decisions already recorded.

Every capture that got a hash answer stores the gate's own inputs: `top_sim`
(the top unique hit, 0-100), `lead` (its margin over the nearest different
card) and `gate_used` (0 = accepted locally, 1 = paid the server, NULL = the
capture never reached a decision). Replaying the rule over those numbers says
what a different MIN_TRUSTED_SIM would have decided, without another scan.

The rule replayed is the one in src/static/js/main.js:

    strong     = candidates.length > 0 && top_sim >= MIN_TRUSTED_SIM
    candidates = hits at or above 78 whose lead, when there is a runner-up,
                 is at least MARGIN (1.5)

so a capture is decided locally at a threshold when its top_sim clears it and
its lead (if it has one) clears MARGIN. A capture with no hash answer has no
candidate to accept and pays the gate at every threshold.

For each device and threshold it prints what the choice buys and costs:

* skips  — captures that would have skipped the server but actually paid it.
  Their recorded gate_ms is the time that would have been saved. A capture can
  pay the gate twice, so this counts captures, not requests.
* saved  — that time, in total for the window, with the per-capture median.
* extra  — going the other way: captures accepted locally today that a higher
  threshold would send to the gate, costed at the device's median gate time
  (an estimate, marked as one).
* accept / gate said no — of the captures decided locally at that threshold,
  how many ended in a match, and how many ended otherwise. The second number
  is the false accepts: the gate ran and refused them, so accepting them
  locally would have filed a card anyway.

The rates are retrospective. They say how captures in a confidence band ended
under the shipped rules, which is the only ground truth these rows hold; a
wrong local accept that the user then corrected is recorded in the scan labels
beside the frames, not here.

    python scripts/scan_metrics_threshold.py                # last 7 days
    python scripts/scan_metrics_threshold.py --days 30
    python scripts/scan_metrics_threshold.py --json
"""
import argparse
import json
import os
import sys
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from services import scan_metrics  # noqa: E402

# Mirrors MARGIN and the candidate floor in src/static/js/main.js. If either
# moves there, it has to move here or the sweep replays a rule that no longer
# exists.
MARGIN = 1.5
SIM_FLOOR = 78


def measurable(row):
    """A capture whose gate decision can be replayed: an answer, and a decision."""
    return row["top_sim"] is not None and row["gate_used"] is not None


def locally_acceptable(row, threshold):
    """Would this capture's hash answer have been accepted locally at `threshold`?"""
    if row["top_sim"] < max(threshold, SIM_FLOOR):
        return False
    lead = row["lead"]
    return lead is None or lead >= MARGIN


def device_key(row):
    return (row["device_class"] or "unknown",
            row["device"] or "unknown",
            row["browser"] or "unknown")


def sweep(rows, thresholds):
    """Per device, per threshold: what skipping the gate buys and what it risks."""
    groups = {}
    for row in rows:
        if (row["kind"] or "capture") != "capture":
            continue
        groups.setdefault(device_key(row), []).append(row)

    result = []
    for key, device_rows in groups.items():
        replayable = [row for row in device_rows if measurable(row)]
        gated = [row for row in replayable if row["gate_used"]]
        gate_times = [float(row["gate_ms"]) for row in gated if row["gate_ms"]]
        typical_gate = median(gate_times) if gate_times else None

        band = []
        for threshold in thresholds:
            local = [row for row in replayable if locally_acceptable(row, threshold)]
            skipped = [row for row in local if row["gate_used"]]
            saved = [float(row["gate_ms"]) for row in skipped if row["gate_ms"]]
            decided = [row for row in local if row["outcome"]]
            matches = [row for row in decided if row["outcome"] == "match"]
            extra = [row for row in replayable
                     if not row["gate_used"] and not locally_acceptable(row, threshold)]
            band.append({
                "threshold": threshold,
                "replayable": len(replayable),
                "local": len(local),
                "gated": len(replayable) - len(local),
                "skips": len(skipped),
                "saved_ms": round(sum(saved), 1),
                "saved_p50_ms": round(median(saved), 1) if saved else None,
                "decided": len(decided),
                "accepted": len(matches),
                "refused": len(decided) - len(matches),
                "extra_gated": len(extra),
                "extra_cost_ms": (round(len(extra) * typical_gate, 1)
                                  if extra and typical_gate else None),
            })

        result.append({
            "device_class": key[0], "device": key[1], "browser": key[2],
            "captures": len(device_rows),
            "replayable": len(replayable),
            "local_today": sum(1 for row in replayable if not row["gate_used"]),
            "gated_today": len(gated),
            "no_hash_answer": len(device_rows) - len(replayable),
            "gate_p50_ms": round(typical_gate, 1) if typical_gate else None,
            "thresholds": band,
        })

    result.sort(key=lambda d: (-d["replayable"], d["device"]))
    return result


def seconds(value):
    return "-" if value is None else f"{value / 1000:.1f} s"


def report(devices):
    """One block per device: the sweep table, then what the table cannot say."""
    for device in devices:
        head = (f"{device['device_class']} · {device['device']} "
                f"({device['browser']}) — {device['captures']} capture(s), "
                f"{device['replayable']} with a hash answer: "
                f"{device['local_today']} local, {device['gated_today']} gated")
        print(head)
        if device["gate_p50_ms"]:
            print(f"  median gate {seconds(device['gate_p50_ms'])} per gated capture")
        if not device["replayable"]:
            print("  no replayable capture: nothing to sweep\n")
            continue
        print("   t    local / replay   skips   saved (p50)            "
              "extra gated (est)        accept            gate said no")
        for band in device["thresholds"]:
            share = 100 * band["local"] / band["replayable"]
            local = f"{band['local']}/{band['replayable']} {share:>4.0f}%"
            saved = (f"{seconds(band['saved_ms'])} "
                     f"(p50 {seconds(band['saved_p50_ms'])})") if band["skips"] else "-"
            extra = (f"+{band['extra_gated']} "
                     f"(est {seconds(band['extra_cost_ms'])})") if band["extra_gated"] else "-"
            accept = (f"{band['accepted']}/{band['decided']} "
                      f"{100 * band['accepted'] / band['decided']:>4.0f}%"
                      if band["decided"] else "-")
            print(f"  {band['threshold']:>3}  {local:<18}{band['skips']:>7}   "
                  f"{saved:<24}{extra:<24}{accept:<18}{band['refused']:>2}")
        if device["no_hash_answer"]:
            print(f"  {device['no_hash_answer']} capture(s) with no hash answer "
                  f"always pay the gate at any threshold")
        print()


def main():
    parser = argparse.ArgumentParser(
        description="Sweep MIN_TRUSTED_SIM against recorded gate decisions.")
    parser.add_argument("--days", type=int, default=7, help="window in days (default: 7)")
    parser.add_argument("--db", default=os.environ.get("DATA_DIR", str(ROOT / "data")))
    parser.add_argument("--min", type=float, default=80, dest="low",
                        help="lowest threshold (default: 80)")
    parser.add_argument("--max", type=float, default=92, dest="high",
                        help="highest threshold (default: 92)")
    parser.add_argument("--step", type=float, default=1, help="threshold step (default: 1)")
    parser.add_argument("--json", action="store_true", help="print the sweep as JSON")
    args = parser.parse_args()

    db_path = Path(args.db)
    if db_path.is_dir():
        db_path = db_path / "pokemon_cards.db"
    if not db_path.exists():
        print(f"No database at {db_path}.")
        return 1

    thresholds = []
    value = args.low
    while value <= args.high + 1e-9:
        thresholds.append(round(value, 1))
        value += args.step

    rows = scan_metrics.recent(str(db_path), days=args.days)
    devices = sweep(rows, thresholds)
    if args.json:
        print(json.dumps({"window_days": args.days, "margin": MARGIN,
                          "sim_floor": SIM_FLOOR, "devices": devices}, indent=2))
        return 0

    captures = sum(1 for row in rows if (row["kind"] or "capture") == "capture")
    print(f"Last {args.days} day(s): {captures} capture(s), "
          f"MIN_TRUSTED_SIM {args.low:g}-{args.high:g} step {args.step:g}\n")
    if not devices:
        print("No captures in the window.")
        return 0
    report(devices)
    return 0


if __name__ == "__main__":
    sys.exit(main())
