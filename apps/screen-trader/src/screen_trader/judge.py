"""The judge. Its job is to reject work, not to bless it.

Everything here answers one question: is this claim backed by something other
than the claim itself? So a check that cannot run returns UNPROVEN and UNPROVEN
fails the report - a judge that says "fine" about a thing it never looked at is
worse than no judge, because it launders an assertion into a verdict.

Three things it refuses to take on trust.

A per-item special case (§6). Detected from the catalogue, not from a list of
banned words: a string literal in the agent's own source that IS a known item
name, sitting where it can steer control flow. Legitimate conditional logic
branches on measurable properties - a rarity tier, a hue spread, a score - and
those literals are not item names, so they never trip this. The catalogue is
supplied by the caller; without it the check is UNPROVEN rather than passed.

An unmeasured claim. Every claim must cite files that exist and are non-empty,
and an accuracy claim must name a ground truth that is not the agent itself.
Rates are recomputed here from the counts; a rate that disagrees with its own
counts is a fabrication, not a rounding error.

A quietly moved number. The baseline records every module-level constant in the
agent - this file's latency budgets included, so relaxing a budget is caught by
the same mechanism as relaxing a match threshold - and a changed constant fails
unless a claim in the same results directory re-measures it by name.
"""

from __future__ import annotations

import ast
import io
import json
import math
import time
import tokenize
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Literal

from screen_trader.item_match import normalize

Outcome = Literal["PASS", "FAIL", "UNPROVEN"]

# An action that does not wait on the game to redraw: a tap, a crop, a match.
UNGUARDED_BUDGET_MS = 50
# An action gated on the game answering: a scene change, a search settling.
GUARDED_BUDGET_MS = 500
# Percentiles below p99 hide the tail that actually strands a trade.
REPORTED_PERCENTILES = (50, 95, 99)
# The percentile judged against the budget. p50 hides the tail, p99 is one
# sample in a hundred; p95 is what a trade feels.
BUDGET_PERCENTILE = 95
# A p99 off a handful of samples is noise wearing a measurement's clothes.
MIN_LATENCY_SAMPLES = 20
# Below this an accuracy rate cannot tell 99% from 93%.
MIN_ACCURACY_SAMPLES = 30
# Emulator run-to-run jitter is real; a fifth slower than baseline is not.
LATENCY_REGRESSION_TOLERANCE = 1.2
# Results untouched for longer than this are a stalled track, not a done one.
STALL_HOURS = 6
# Shorter than this, a catalogue name ("Bat", "Key", "Log") is likelier an
# ordinary word in the code than a reference to that item.
MIN_NAME_LENGTH = 3
# Two names enumerated together is a bucket. One is a comparison, caught below.
MIN_BUCKET_NAMES = 2
# How the agent's own code names an item's identity. This is the code's
# vocabulary rather than a list of items, so it holds for unseen items too.
IDENTITY_WORDS = frozenset(
    {
        "name",
        "names",
        "item",
        "items",
        "label",
        "display",
        "ocr",
        "text",
        "card",
        "plate",
        "title",
        "read",
    }
)
ABANDONED_MARKERS = ("TODO", "FIXME", "XXX", "HACK", "NotImplementedError")
_FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
# Ground truths that are the agent reading its own homework.
SELF_WITNESS = frozenset({"ocr", "agent", "pipeline", "self", "bot"})


class JudgeError(Exception):
    """The judge cannot run - broken input, not a failing verdict."""


@dataclass(frozen=True)
class Verdict:
    check: str
    outcome: Outcome
    reason: str
    evidence: tuple[str, ...] = ()

    def text(self) -> str:
        lines = [f"[{self.outcome}] {self.check}: {self.reason}"]
        lines += [f"    {e}" for e in self.evidence]
        return "\n".join(lines)


@dataclass
class Report:
    verdicts: list[Verdict] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        """UNPROVEN counts against: an unrun check has not passed."""
        return bool(self.verdicts) and all(v.outcome == "PASS" for v in self.verdicts)

    def text(self) -> str:
        counts = {o: 0 for o in ("PASS", "FAIL", "UNPROVEN")}
        for verdict in self.verdicts:
            counts[verdict.outcome] += 1
        head = (
            f"{'ACCEPTED' if self.ok else 'REJECTED'} - "
            f"{counts['PASS']} pass, {counts['FAIL']} fail, "
            f"{counts['UNPROVEN']} unproven"
        )
        return "\n".join([head, *(v.text() for v in self.verdicts)])


def load_roster(catalogue: Path) -> set[str]:
    """Normalized item names from a catalogue export.

    Normalized by the matcher's own normalize(), so the judge and the agent
    agree on when two spellings are the same item.
    """
    items = json.loads(catalogue.read_text(encoding="utf-8"))
    roster = {
        normalize(item[key])
        for item in items
        for key in ("inGameName", "displayName")
        if item.get(key)
    }
    roster = {name for name in roster if len(name) >= MIN_NAME_LENGTH}
    if not roster:
        raise JudgeError(f"{catalogue} yielded no item names")
    return roster


def percentile(samples: Iterable[float], pct: int) -> float:
    """Nearest-rank, no interpolation - every reported number is a real sample."""
    ordered = sorted(samples)
    if not ordered:
        raise JudgeError("percentile of nothing")
    rank = math.ceil(pct / 100 * len(ordered))
    return ordered[max(rank - 1, 0)]


def _is_name_shaped(text: str) -> bool:
    """Whether a literal could be an item name at all.

    Item names carry letters and nothing but letters, digits, spaces and the
    punctuation names use. This is what stops normalize() manufacturing a match
    out of a message fragment: "): missing" folds to "missing", which is a real
    item, and the shape test rejects it before the roster is ever consulted.
    """
    stripped = text.strip()
    if not any(c.isalpha() for c in stripped):
        return False
    return all(c.isalnum() or c in " _-'" for c in stripped)


def _catalogue_name(node: ast.expr, roster: set[str]) -> str | None:
    if not isinstance(node, ast.Constant) or not isinstance(node.value, str):
        return None
    if not _is_name_shaped(node.value):
        return None
    return node.value if normalize(node.value) in roster else None


def _container_names(node: ast.expr, roster: set[str]) -> list[str]:
    """Catalogue names among a container literal's elements, if it is a bucket.

    A container is a bucket when the names outnumber everything else in it: a
    tuple of two item names is a bucket, a dict keyed by glyph is not.
    """
    if isinstance(node, ast.Dict):
        elements = [k for k in node.keys if k is not None]
    elif isinstance(node, (ast.Set, ast.List, ast.Tuple)):
        elements = list(node.elts)
    else:
        return []
    names = [n for e in elements if (n := _catalogue_name(e, roster))]
    if len(names) < MIN_BUCKET_NAMES or len(names) * 2 <= len(elements):
        return []
    return names


def _other_side(node: ast.Compare, constant: ast.expr) -> str:
    side = node.comparators[0] if node.left is constant else node.left
    return ast.unparse(side)


def _names_identity(expression: str) -> bool:
    words = [w for part in expression.split(".") for w in part.split("_")]
    return any(w.lower() in IDENTITY_WORDS for w in words)


def _located(findings: list[tuple[str, int, str]], prefix: str = "") -> tuple[str, ...]:
    return tuple(f"{prefix}{file}:{line} {what}" for file, line, what in sorted(findings))


def _relative(path: Path, source_root: Path) -> str:
    return path.relative_to(source_root).as_posix()


def _source_files(source_root: Path) -> list[Path]:
    if not source_root.is_dir():
        raise JudgeError(f"no source tree at {source_root}")
    return sorted(
        p for p in source_root.rglob("*.py") if "__pycache__" not in p.parts
    )


def check_item_special_cases(source_root: Path, roster: set[str]) -> Verdict:
    """§6: no per-item special cases, no hardcoded item buckets.

    Reported by confidence, because the two shapes are not equally certain. A
    bucket, or a comparison whose other side is named for an item's identity,
    is decided here. A lone item name compared against something else is only
    suspect, and a suspect finding leaves the check UNPROVEN for a human to
    settle rather than passing it quietly.
    """
    decided: list[tuple[str, int, str]] = []
    suspect: list[tuple[str, int, str]] = []
    files = _source_files(source_root)

    for path in files:
        tree = ast.parse(path.read_text(encoding="utf-8"))
        buckets: dict[str, int] = {}
        named: set[int] = set()

        for node in ast.walk(tree):
            if not isinstance(node, ast.Assign) or len(node.targets) != 1:
                continue
            names = _container_names(node.value, roster)
            if not names or not isinstance(node.targets[0], ast.Name):
                continue
            named.add(id(node.value))
            buckets[node.targets[0].id] = node.lineno
            decided.append(
                (
                    _relative(path, source_root),
                    node.lineno,
                    f"bucket {node.targets[0].id} = {', '.join(names)}",
                )
            )

        for node in ast.walk(tree):
            if id(node) not in named and (names := _container_names(node, roster)):
                decided.append(
                    (
                        _relative(path, source_root),
                        node.lineno,
                        f"inline bucket of {', '.join(names)}",
                    )
                )
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
                if node.id in buckets:
                    decided.append(
                        (
                            _relative(path, source_root),
                            node.lineno,
                            f"steers on bucket {node.id} "
                            f"(defined line {buckets[node.id]})",
                        )
                    )
            if isinstance(node, ast.Compare):
                for operand in [node.left, *node.comparators]:
                    name = _catalogue_name(operand, roster)
                    if not name:
                        continue
                    other = _other_side(node, operand)
                    finding = (
                        _relative(path, source_root),
                        node.lineno,
                        f"{other} vs item {name!r}",
                    )
                    (decided if _names_identity(other) else suspect).append(finding)
            if isinstance(node, ast.Match):
                subject = ast.unparse(node.subject)
                for case in node.cases:
                    for pattern in ast.walk(case.pattern):
                        if not isinstance(pattern, ast.MatchValue):
                            continue
                        name = _catalogue_name(pattern.value, roster)
                        if not name:
                            continue
                        finding = (
                            _relative(path, source_root),
                            pattern.lineno,
                            f"case {name!r} on {subject}",
                        )
                        target = decided if _names_identity(subject) else suspect
                        target.append(finding)

    if decided:
        return Verdict(
            "item_special_cases",
            "FAIL",
            f"{len(decided)} per-item special case(s) in shipped agent code, "
            f"{len(suspect)} further literal(s) to adjudicate",
            _located(decided) + _located(suspect, "suspect: "),
        )
    if suspect:
        return Verdict(
            "item_special_cases",
            "UNPROVEN",
            f"{len(suspect)} literal(s) name a catalogue item; adjudicate each",
            _located(suspect, "suspect: "),
        )
    return Verdict(
        "item_special_cases",
        "PASS",
        f"no catalogue name steers control flow across {len(files)} files",
    )


def check_abandoned_work(source_root: Path) -> Verdict:
    """Unfinished work that shipped anyway.

    Comments, docstrings and unimplemented raises only. A marker inside an
    ordinary string is data - this module's own marker tuple is the proof of
    that, and a scanner that flagged it would be reporting itself.
    """
    found: list[str] = []
    for path in _source_files(source_root):
        source = path.read_text(encoding="utf-8")
        tree = ast.parse(source)
        for token in tokenize.generate_tokens(io.StringIO(source).readline):
            if token.type == tokenize.COMMENT and any(
                marker in token.string for marker in ABANDONED_MARKERS
            ):
                found.append(f"{path}:{token.start[0]} {token.string.strip()}")
        for node in ast.walk(tree):
            if isinstance(node, (ast.Module, ast.ClassDef, *_FUNCTIONS)):
                doc = ast.get_docstring(node) or ""
                for marker in ABANDONED_MARKERS:
                    if marker in doc:
                        line = getattr(node, "lineno", 1)
                        found.append(f"{path}:{line} {marker} in docstring")
            if isinstance(node, ast.Raise) and "NotImplementedError" in ast.unparse(node):
                found.append(f"{path}:{node.lineno} {ast.unparse(node)}")

    if found:
        return Verdict(
            "abandoned_work", "FAIL", f"{len(found)} unfinished marker(s)", tuple(found)
        )
    return Verdict("abandoned_work", "PASS", "no unfinished markers in agent source")


def module_constants(source_root: Path) -> dict[str, float]:
    """Every module-level numeric constant, keyed file:NAME.

    This file's own budgets are in here too - relaxing a budget is the same act
    as relaxing a match threshold and is caught the same way.
    """
    constants: dict[str, float] = {}
    for path in _source_files(source_root):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in tree.body:
            if not isinstance(node, ast.Assign) or len(node.targets) != 1:
                continue
            target = node.targets[0]
            if not isinstance(target, ast.Name) or not target.id.isupper():
                continue
            value = node.value
            sign = 1
            if isinstance(value, ast.UnaryOp) and isinstance(value.op, ast.USub):
                sign, value = -1, value.operand
            if isinstance(value, ast.Constant) and isinstance(value.value, (int, float)):
                if not isinstance(value.value, bool):
                    key = f"{_relative(path, source_root)}:{target.id}"
                    constants[key] = sign * value.value
    return constants


def _claims(results: Path) -> list[dict]:
    path = results / "claims.json"
    if not path.is_file():
        return []
    claims = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(claims, list):
        raise JudgeError(f"{path} is not a list of claims")
    for claim in claims:
        if not isinstance(claim, dict) or not claim.get("id"):
            raise JudgeError(f"{path} holds a claim with no id")
    return claims


def _evidence_gap(claim: dict, results: Path) -> Verdict | None:
    """The verdict on this claim's citations, or None when there is nothing wrong
    with them."""
    cited = claim.get("evidence") or []
    if not cited:
        return Verdict(
            f"claim:{claim['id']}", "FAIL", "asserted with no evidence cited"
        )
    missing = [
        c
        for c in cited
        if not (results / c).is_file() or (results / c).stat().st_size == 0
    ]
    if missing:
        return Verdict(
            f"claim:{claim['id']}",
            "FAIL",
            f"{len(missing)} cited artefact(s) missing or empty",
            tuple(missing),
        )
    return None


def _check_accuracy(claim: dict, results: Path) -> Verdict:
    check = f"claim:{claim['id']}"
    truth = str(claim.get("ground_truth") or "").lower()
    if not truth:
        return Verdict(check, "UNPROVEN", "no ground truth named")
    if truth in SELF_WITNESS:
        return Verdict(check, "FAIL", f"ground truth {truth!r} is the agent itself")

    samples, correct = claim.get("samples"), claim.get("correct")
    if not isinstance(samples, int) or not isinstance(correct, int):
        return Verdict(check, "UNPROVEN", "no sample and correct counts")
    if correct > samples:
        return Verdict(check, "FAIL", f"{correct} correct out of {samples}")
    if samples < MIN_ACCURACY_SAMPLES:
        return Verdict(
            check, "UNPROVEN", f"{samples} samples, under {MIN_ACCURACY_SAMPLES}"
        )
    if claim.get("excluded") and not claim.get("exclusion_reason"):
        return Verdict(
            check, "FAIL", f"{claim['excluded']} samples excluded with no reason"
        )

    rate = correct / samples
    stated = claim.get("rate")
    if stated is not None and abs(float(stated) - rate) > 0.0005:
        return Verdict(
            check, "FAIL", f"states {float(stated):.4f}, counts give {rate:.4f}"
        )
    return Verdict(
        check,
        "PASS",
        f"{correct}/{samples} = {rate:.4f} against {truth}",
        tuple(claim["evidence"]),
    )


def _check_latency(claim: dict) -> Verdict:
    check = f"claim:{claim['id']}"
    durations = claim.get("durations_ms")
    if not durations:
        if any(k in claim for k in ("mean_ms", "average_ms", "avg_ms")):
            return Verdict(check, "FAIL", "a bare average, with no samples behind it")
        return Verdict(check, "UNPROVEN", "no durations recorded")
    if len(durations) < MIN_LATENCY_SAMPLES:
        return Verdict(
            check,
            "UNPROVEN",
            f"{len(durations)} samples, under {MIN_LATENCY_SAMPLES}",
        )
    guarded = claim.get("guarded")
    if not isinstance(guarded, bool):
        return Verdict(check, "UNPROVEN", "does not say whether the action is guarded")

    points = {p: percentile(durations, p) for p in REPORTED_PERCENTILES}
    spread = ", ".join(f"p{p}={points[p]:.1f}ms" for p in REPORTED_PERCENTILES)
    budget = GUARDED_BUDGET_MS if guarded else UNGUARDED_BUDGET_MS
    if points[BUDGET_PERCENTILE] > budget:
        return Verdict(
            check,
            "FAIL",
            f"p{BUDGET_PERCENTILE} over the "
            f"{'guarded' if guarded else 'unguarded'} {budget}ms budget - {spread}",
        )
    return Verdict(check, "PASS", f"{spread} within {budget}ms", tuple(claim["evidence"]))


def check_claims(results: Path, claims: list[dict]) -> list[Verdict]:
    verdicts = []
    for claim in claims:
        gap = _evidence_gap(claim, results)
        if gap:
            verdicts.append(gap)
            continue
        kind = claim.get("kind")
        if kind == "accuracy":
            verdicts.append(_check_accuracy(claim, results))
        elif kind == "latency":
            verdicts.append(_check_latency(claim))
        else:
            verdicts.append(
                Verdict(f"claim:{claim['id']}", "UNPROVEN", f"unknown kind {kind!r}")
            )
    return verdicts


def check_regressions(
    baseline: dict, claims: list[dict], constants: dict[str, float]
) -> list[Verdict]:
    """Accuracy may not fall, latency may not creep, thresholds may not move
    unless a claim re-measures them by name."""
    verdicts: list[Verdict] = []
    remeasured = {c for claim in claims for c in claim.get("constants", ())}

    moved = [
        f"{key}: {was} -> {constants[key]} (no claim re-measures it)"
        for key, was in baseline.get("constants", {}).items()
        if key in constants and constants[key] != was and key not in remeasured
    ]
    dropped = [key for key in baseline.get("constants", {}) if key not in constants]
    if moved or dropped:
        verdicts.append(
            Verdict(
                "constants",
                "FAIL",
                f"{len(moved)} constant(s) moved unmeasured, {len(dropped)} deleted",
                tuple(moved + [f"{key}: deleted" for key in dropped]),
            )
        )
    else:
        verdicts.append(
            Verdict("constants", "PASS", f"{len(constants)} constants match baseline")
        )

    for claim in claims:
        check = f"regression:{claim['id']}"
        was = baseline.get("accuracy", {}).get(claim["id"])
        if was is not None and claim.get("samples"):
            now = claim["correct"] / claim["samples"]
            if now < was:
                verdicts.append(
                    Verdict(check, "FAIL", f"accuracy {was:.4f} -> {now:.4f}")
                )
        ceiling = baseline.get("latency_p95_ms", {}).get(claim["id"])
        if ceiling is not None and claim.get("durations_ms"):
            now = percentile(claim["durations_ms"], BUDGET_PERCENTILE)
            if now > ceiling * LATENCY_REGRESSION_TOLERANCE:
                verdicts.append(
                    Verdict(check, "FAIL", f"p95 {ceiling:.1f}ms -> {now:.1f}ms")
                )
    return verdicts


def check_progress(
    results: Path, claims: list[dict], expect: tuple[str, ...]
) -> Verdict:
    """Stalled (nothing written lately) or abandoned (a track never reported)."""
    delivered = {claim["id"] for claim in claims}
    absent = [claim_id for claim_id in expect if claim_id not in delivered]
    if absent:
        return Verdict(
            "progress", "FAIL", f"{len(absent)} expected claim(s) never landed",
            tuple(absent),
        )
    written = [p.stat().st_mtime for p in results.rglob("*") if p.is_file()]
    if not written:
        return Verdict("progress", "FAIL", f"{results} is empty")
    idle_hours = (time.time() - max(written)) / 3600
    if idle_hours > STALL_HOURS:
        return Verdict(
            "progress", "FAIL", f"nothing written for {idle_hours:.1f}h (stalled)"
        )
    return Verdict(
        "progress", "PASS", f"{len(claims)} claims, last write {idle_hours:.1f}h ago"
    )


def judge(
    source_root: Path,
    *,
    roster: set[str] | None = None,
    results: Path | None = None,
    baseline: dict | None = None,
    expect: tuple[str, ...] = (),
) -> Report:
    """Every check, with an UNPROVEN standing in for each one that cannot run."""
    report = Report()
    if roster:
        report.verdicts.append(check_item_special_cases(source_root, roster))
    else:
        report.verdicts.append(
            Verdict("item_special_cases", "UNPROVEN", "no catalogue supplied")
        )
    report.verdicts.append(check_abandoned_work(source_root))

    if results is None:
        report.verdicts.append(
            Verdict("claims", "UNPROVEN", "no results directory supplied")
        )
        return report

    claims = _claims(results)
    if not claims:
        report.verdicts.append(
            Verdict("claims", "FAIL", f"no claims under {results}")
        )
        return report

    report.verdicts += check_claims(results, claims)
    report.verdicts.append(check_progress(results, claims, expect))
    if baseline is None:
        report.verdicts.append(
            Verdict("constants", "UNPROVEN", "no baseline to compare against")
        )
        return report
    report.verdicts += check_regressions(
        baseline, claims, module_constants(source_root)
    )
    return report


def write_baseline(source_root: Path, results: Path, path: Path) -> dict:
    """Record what the next run may not regress against."""
    claims = _claims(results)
    baseline = {
        "recorded": time.time(),
        "constants": module_constants(source_root),
        "accuracy": {
            c["id"]: c["correct"] / c["samples"]
            for c in claims
            if c.get("kind") == "accuracy" and c.get("samples")
        },
        "latency_p95_ms": {
            c["id"]: percentile(c["durations_ms"], BUDGET_PERCENTILE)
            for c in claims
            if c.get("kind") == "latency" and c.get("durations_ms")
        },
    }
    path.write_text(json.dumps(baseline, indent=2), encoding="utf-8")
    return baseline


if __name__ == "__main__":
    import sys

    args = dict(arg.split("=", 1) for arg in sys.argv[1:] if "=" in arg)
    if "source" not in args:
        raise SystemExit("usage: judge.py source=agent [catalogue=] [results=] [baseline=]")
    report = judge(
        Path(args["source"]),
        roster=load_roster(Path(args["catalogue"])) if "catalogue" in args else None,
        results=Path(args["results"]) if "results" in args else None,
        baseline=(
            json.loads(Path(args["baseline"]).read_text(encoding="utf-8"))
            if "baseline" in args
            else None
        ),
    )
    print(report.text())
    raise SystemExit(0 if report.ok else 1)
