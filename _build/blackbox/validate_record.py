from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

from kinetics import Feng, Rates, solve, suvr

SCHEMA = Path(__file__).resolve().parents[2] / "models/blackbox/kinetic-run.schema.json"
WINDOWS = [(80, 100), (110, 130), (160, 180)]


def validate_record(record: dict[str, Any], *, replay: bool = False) -> None:
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)

    def finite(value: Any) -> None:
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError("JSON numbers must be finite")
        if isinstance(value, dict):
            for child in value.values():
                finite(child)
        elif isinstance(value, list):
            for child in value:
                finite(child)

    finite(record)
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(record)
    config = dict(record["input"])
    for key in ("kind", "delay_min"):
        config.pop(key)
    Feng(**config)
    target, reference = (Rates.model_validate(record[key]["rates"]) for key in ("target", "reference"))
    for rates in (target, reference):
        if rates.K1 > 10 or rates.k2 + rates.k3 + rates.k4 > 10:
            raise ValueError("Rates exceed the declared RK4 operating range")
    if record["target"]["atlas"]["id"] == record["reference"]["atlas"]["id"]:
        raise ValueError("Target and reference IDs must be distinct")
    dvr = target.vt / reference.vt
    checks = {"vt_target": target.vt, "vt_reference": reference.vt, "dvr": dvr,
              "dvr_minus_one": dvr - 1, "k3_over_k4": target.k3 / target.k4}
    metrics = record["metrics"]
    for key, expected in checks.items():
        if not math.isclose(metrics[key], expected, rel_tol=1e-10, abs_tol=1e-12):
            raise ValueError(f"Inconsistent derived metric {key}")
    if [(w["start_min"], w["end_min"]) for w in metrics["windows"]] != WINDOWS:
        raise ValueError("Unexpected SUVR window sequence")
    if replay:
        end = record["solver"]["end_min"]
        delay = record["input"]["delay_min"]
        arterial = Feng(**config)
        values = suvr(solve(target, [0, end], arterial, delay_min=delay),
                      solve(reference, [0, end], arterial, delay_min=delay), WINDOWS)
        for actual, window in zip(values, metrics["windows"]):
            if not math.isclose(actual, window["suvr"], rel_tol=2e-5, abs_tol=2e-7):
                raise ValueError("SUVR replay mismatch")
    provenance = record["provenance"]
    sources = {item["id"] for item in provenance["sources"]}
    claims = provenance["claims"]
    if len(sources) != len(provenance["sources"]) or len({c["id"] for c in claims}) != len(claims):
        raise ValueError("Duplicate provenance IDs")
    for claim in claims:
        ids = set(claim["source_ids"])
        if (ids - sources or len(ids) != len(claim["source_ids"])
            or (claim["status"] == "measured_summary" and not ids)):
            raise ValueError(f"Invalid source references for {claim['id']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("record", type=Path)
    parser.add_argument("--replay", action="store_true")
    args = parser.parse_args()
    validate_record(json.loads(args.record.read_text(encoding="utf-8")), replay=args.replay)
    print("Valid Black Box run")
