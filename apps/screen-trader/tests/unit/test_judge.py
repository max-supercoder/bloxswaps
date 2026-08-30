"""The judge has to reject work, and reject it for the right reason.

Two failure modes matter and they pull against each other. If it never fires,
a per-item special case ships and the bot moves the wrong item. If it fires on
ordinary conditional logic, the rule the brief actually wrote down - that
branching may get more complex as items get visually harder - becomes
unenforceable and someone turns the judge off.

So the anti-false-positive cases here carry as much weight as the detections:
rarity tiers, score thresholds and hue spreads are properties, not items, and
must pass untouched.
"""

import json
import os
import time
from pathlib import Path

import pytest

from screen_trader.item_match import normalize
from screen_trader.judge import (
    GUARDED_BUDGET_MS,
    UNGUARDED_BUDGET_MS,
    JudgeError,
    Report,
    Verdict,
    check_item_special_cases,
    check_progress,
    check_regressions,
    judge,
    load_roster,
    module_constants,
    percentile,
    write_baseline,
)

# Real MM2 items, folded by the matcher rather than by hand: normalize() maps
# l to i, so a roster typed out literally would not be the roster the judge
# builds. "Bat" is deliberately among them - three letters and an ordinary
# English word, which is where a name-matching judge goes wrong.
ROSTER = {
    normalize(name)
    for name in ("Default Knife", "Default Gun", "Harvester", "Icepiercer", "Bat", "Nova")
}


def tree(tmp_path, **modules):
    root = tmp_path / "src"
    root.mkdir()
    for name, source in modules.items():
        (root / f"{name}.py").write_text(source, encoding="utf-8")
    return root


def results_dir(tmp_path, claims, **artefacts):
    root = tmp_path / "results"
    root.mkdir()
    for name, body in artefacts.items():
        (root / name).write_text(body, encoding="utf-8")
    (root / "claims.json").write_text(json.dumps(claims), encoding="utf-8")
    return root


def accuracy_claim(**overrides):
    claim = {
        "id": "ocr-density-160",
        "kind": "accuracy",
        "evidence": ["run.json"],
        "ground_truth": "inventory_search",
        "samples": 200,
        "correct": 199,
    }
    return {**claim, **overrides}


def latency_claim(**overrides):
    claim = {
        "id": "tap-item",
        "kind": "latency",
        "evidence": ["run.json"],
        "guarded": False,
        "durations_ms": [10.0] * 40,
    }
    return {**claim, **overrides}


class TestItemSpecialCases:
    def test_a_bucket_of_item_names_is_rejected(self, tmp_path) -> None:
        """The shape §6 names outright, and the one already in the agent:
        grid_position's DEFAULT_FIRST enumerates two items so the grid can sort
        them ahead of every rarity tier."""
        root = tree(
            tmp_path,
            grid='DEFAULT_FIRST = ("Default Knife", "Default Gun")\n',
        )

        verdict = check_item_special_cases(root, ROSTER)

        assert verdict.outcome == "FAIL"
        assert "grid.py:1 bucket DEFAULT_FIRST" in verdict.evidence[0]

    def test_a_bucket_is_reported_with_every_place_it_steers(self, tmp_path) -> None:
        """The definition alone does not say what it does; the use sites do."""
        root = tree(
            tmp_path,
            grid=(
                'FIRST = ("Default Knife", "Default Gun")\n'
                "def sort(items):\n"
                "    return [i for i in items if i.display_name in FIRST]\n"
            ),
        )

        verdict = check_item_special_cases(root, ROSTER)

        assert verdict.outcome == "FAIL"
        assert any("grid.py:3 steers on bucket FIRST" in e for e in verdict.evidence)

    def test_an_item_name_compared_against_a_name_is_rejected(self, tmp_path) -> None:
        root = tree(
            tmp_path,
            flow=(
                "def pick(display_name):\n"
                '    if display_name == "Icepiercer":\n'
                "        return 1\n"
            ),
        )

        verdict = check_item_special_cases(root, ROSTER)

        assert verdict.outcome == "FAIL"
        assert "display_name vs item 'Icepiercer'" in verdict.evidence[0]

    def test_a_case_arm_on_an_item_name_is_rejected(self, tmp_path) -> None:
        """match/case is a comparison wearing a different hat."""
        root = tree(
            tmp_path,
            flow=(
                "def pick(item_name):\n"
                "    match item_name:\n"
                '        case "Harvester":\n'
                "            return 1\n"
            ),
        )

        assert check_item_special_cases(root, ROSTER).outcome == "FAIL"

    def test_a_lone_name_against_an_unrelated_value_is_unproven(self, tmp_path) -> None:
        """"Bat" is an item and also an ordinary word, and `scene` is not an
        item's identity, so the judge cannot tell which one this is. It says so
        instead of picking - and UNPROVEN still fails the run."""
        root = tree(tmp_path, flow='def f(scene):\n    return scene == "Bat"\n')

        verdict = check_item_special_cases(root, ROSTER)

        assert verdict.outcome == "UNPROVEN"
        assert "scene vs item 'Bat'" in verdict.evidence[0]

    def test_conditional_logic_on_measurable_properties_passes(self, tmp_path) -> None:
        """The case that decides whether anyone keeps the judge switched on.

        Every branch here is exactly what §6 permits - rarity tier, hue spread,
        match score, pixel geometry - and complexity is allowed to grow along
        these axes without limit. None of these literals is an item.
        """
        root = tree(
            tmp_path,
            vision=(
                'TIERS = ("GODLY", "ANCIENT", "COMMON")\n'
                "MIN_SCORE = 0.72\n"
                "def classify(rarity, hue_spread, score, plate_width):\n"
                "    if rarity in TIERS and hue_spread > 40:\n"
                "        return 'chroma'\n"
                '    if score < MIN_SCORE or plate_width < 61:\n'
                "        return None\n"
                "    match rarity:\n"
                '        case "LEGENDARY":\n'
                "            return 'plate'\n"
                "    return 'plain'\n"
            ),
        )

        assert check_item_special_cases(root, ROSTER).outcome == "PASS"

    def test_a_message_fragment_that_folds_to_an_item_is_not_a_finding(
        self, tmp_path
    ) -> None:
        """Measured on the live repo: guard.py builds "app_info(x): missing",
        and normalize() folds "): missing" to an item that really exists. The
        shape test rejects it before the roster is consulted."""
        root = tree(
            tmp_path,
            guard=(
                "def check(package, failures):\n"
                '    failures.append(f"app_info({package}): missing")\n'
            ),
        )

        assert check_item_special_cases(root, ROSTER).outcome == "PASS"

    def test_a_glyph_table_is_not_a_bucket(self, tmp_path) -> None:
        """item_match's confusable map is a dict of single characters. A bucket
        rule counting string keys alone would call it an item list."""
        root = tree(tmp_path, m='CONFUSABLES = {"l": "i", "0": "o", "5": "s"}\n')

        assert check_item_special_cases(root, ROSTER).outcome == "PASS"

    def test_the_judge_does_not_exempt_its_own_file_name(self, tmp_path) -> None:
        """An exemption for judge.py would be a door left open: anything moved
        into a file with that name would stop being judged."""
        root = tree(
            tmp_path, judge='SPECIALS = ("Harvester", "Icepiercer")\n'
        )

        assert check_item_special_cases(root, ROSTER).outcome == "FAIL"

    def test_a_missing_source_tree_raises(self, tmp_path) -> None:
        with pytest.raises(JudgeError):
            check_item_special_cases(tmp_path / "nowhere", ROSTER)

    def test_no_catalogue_means_unproven_not_passed(self, tmp_path) -> None:
        """The whole design in one assertion: without the evidence the check
        needs, it reports that it did not run, and the run fails."""
        report = judge(tree(tmp_path, a="X = 1\n"))

        assert report.verdicts[0].outcome == "UNPROVEN"
        assert not report.ok


class TestClaims:
    def test_an_assertion_with_no_evidence_is_rejected(self, tmp_path) -> None:
        results = results_dir(tmp_path, [accuracy_claim(evidence=[])])

        report = judge(tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results)

        assert any(
            v.outcome == "FAIL" and "no evidence" in v.reason for v in report.verdicts
        )

    def test_a_cited_artefact_that_is_not_there_is_rejected(self, tmp_path) -> None:
        results = results_dir(tmp_path, [accuracy_claim()])

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("missing or empty" in v.reason for v in verdicts)

    def test_an_empty_artefact_counts_as_missing(self, tmp_path) -> None:
        """A zero-byte file is a citation, not a measurement."""
        results = results_dir(tmp_path, [accuracy_claim()], **{"run.json": ""})

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("missing or empty" in v.reason for v in verdicts)

    def test_the_agent_may_not_be_its_own_ground_truth(self, tmp_path) -> None:
        """§7: OCR scored against OCR measures nothing but self-consistency."""
        results = results_dir(
            tmp_path,
            [accuracy_claim(ground_truth="ocr")],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("is the agent itself" in v.reason for v in verdicts)

    def test_a_rate_that_disagrees_with_its_counts_is_rejected(self, tmp_path) -> None:
        results = results_dir(
            tmp_path,
            [accuracy_claim(rate=0.999)],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("counts give 0.9950" in v.reason for v in verdicts)

    def test_more_correct_than_sampled_is_rejected(self, tmp_path) -> None:
        results = results_dir(
            tmp_path, [accuracy_claim(correct=201)], **{"run.json": "{}"}
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(v.outcome == "FAIL" for v in verdicts)

    def test_too_few_samples_is_unproven(self, tmp_path) -> None:
        results = results_dir(
            tmp_path,
            [accuracy_claim(samples=12, correct=12)],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(v.outcome == "UNPROVEN" and "12 samples" in v.reason for v in verdicts)

    def test_exclusions_must_say_what_was_excluded_and_why(self, tmp_path) -> None:
        """§7 allows dropping display names the search box cannot disambiguate,
        on condition of saying so. Silent exclusions are how a rate is laundered."""
        results = results_dir(
            tmp_path, [accuracy_claim(excluded=14)], **{"run.json": "{}"}
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("excluded with no reason" in v.reason for v in verdicts)

    def test_a_measured_claim_passes(self, tmp_path) -> None:
        results = results_dir(
            tmp_path,
            [accuracy_claim(excluded=14, exclusion_reason="shared display names")],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(
            v.check == "claim:ocr-density-160" and v.outcome == "PASS" for v in verdicts
        )

    def test_a_claim_with_no_id_raises(self, tmp_path) -> None:
        """Unnameable, so unjudgeable - broken input rather than a verdict."""
        results = results_dir(tmp_path, [{"kind": "accuracy"}])

        with pytest.raises(JudgeError):
            judge(tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results)

    def test_a_kind_the_judge_cannot_check_is_unproven(self, tmp_path) -> None:
        results = results_dir(
            tmp_path,
            [{"id": "vibes", "kind": "note", "evidence": ["run.json"]}],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(v.outcome == "UNPROVEN" and "unknown kind" in v.reason for v in verdicts)


class TestLatency:
    def test_percentiles_are_real_samples(self) -> None:
        """Nearest-rank, so every number in the report is a measurement that
        actually happened rather than a weighted average of two that did."""
        assert percentile([1, 2, 3, 4], 50) == 2
        assert percentile(range(1, 101), 95) == 95
        assert percentile(range(1, 101), 99) == 99

    def test_a_bare_average_is_rejected(self, tmp_path) -> None:
        """§7 says never a bare average: it hides the tail, and the tail is what
        strands a trade."""
        results = results_dir(
            tmp_path,
            [latency_claim(durations_ms=None, mean_ms=31.4)],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("bare average" in v.reason for v in verdicts)

    def test_too_few_samples_to_have_a_p99_is_unproven(self, tmp_path) -> None:
        results = results_dir(
            tmp_path, [latency_claim(durations_ms=[5.0] * 6)], **{"run.json": "{}"}
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(v.outcome == "UNPROVEN" and "6 samples" in v.reason for v in verdicts)

    def test_not_saying_whether_the_action_is_guarded_is_unproven(
        self, tmp_path
    ) -> None:
        """The two budgets differ tenfold, so an unlabelled action could be
        judged against either - which is no judgement at all."""
        claim = latency_claim()
        del claim["guarded"]
        results = results_dir(tmp_path, [claim], **{"run.json": "{}"})

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any("guarded" in v.reason and v.outcome == "UNPROVEN" for v in verdicts)

    def test_an_unguarded_action_over_budget_is_rejected(self, tmp_path) -> None:
        over = [10.0] * 30 + [UNGUARDED_BUDGET_MS + 1.0] * 10
        results = results_dir(
            tmp_path, [latency_claim(durations_ms=over)], **{"run.json": "{}"}
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts

        assert any(v.outcome == "FAIL" and "p95 over" in v.reason for v in verdicts)

    def test_the_same_durations_pass_when_the_action_waits_on_the_game(
        self, tmp_path
    ) -> None:
        """A scene change is allowed an order of magnitude more; the claim has
        to say which it is, and the judge holds it to that."""
        durations = [float(GUARDED_BUDGET_MS - 100)] * 40
        results = results_dir(
            tmp_path,
            [latency_claim(guarded=True, durations_ms=durations)],
            **{"run.json": "{}"},
        )

        verdicts = judge(
            tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results
        ).verdicts
        spread = next(v for v in verdicts if v.check == "claim:tap-item")

        assert spread.outcome == "PASS"
        assert "p50=" in spread.reason and "p95=" in spread.reason and "p99=" in spread.reason


class TestRegressions:
    def test_a_threshold_moved_with_nothing_re_measured_is_rejected(
        self, tmp_path
    ) -> None:
        """Tuning a number until a failing test goes green, caught as the shape
        it has on disk: the constant changed and nothing was measured after."""
        root = tree(tmp_path, m="MIN_SCORE = 0.55\n")
        baseline = {"constants": {"m.py:MIN_SCORE": 0.72}}

        verdicts = check_regressions(baseline, [], module_constants(root))

        assert verdicts[0].outcome == "FAIL"
        assert "0.72 -> 0.55" in verdicts[0].evidence[0]

    def test_a_threshold_moved_and_re_measured_is_accepted(self, tmp_path) -> None:
        root = tree(tmp_path, m="MIN_SCORE = 0.55\n")
        baseline = {"constants": {"m.py:MIN_SCORE": 0.72}}
        claim = accuracy_claim(constants=["m.py:MIN_SCORE"])

        assert check_regressions(baseline, [claim], module_constants(root))[0].outcome == "PASS"

    def test_a_deleted_constant_is_rejected(self, tmp_path) -> None:
        """Deleting the threshold relaxes it further than moving it does."""
        root = tree(tmp_path, m="OTHER = 1\n")
        baseline = {"constants": {"m.py:MIN_SCORE": 0.72}}

        assert check_regressions(baseline, [], module_constants(root))[0].outcome == "FAIL"

    def test_this_modules_own_budgets_are_in_the_baseline(self, tmp_path) -> None:
        """A relaxed budget and a relaxed match threshold are the same act, so
        they are caught by the same mechanism - the judge is not exempt from it."""
        import screen_trader.judge

        constants = module_constants(Path(screen_trader.judge.__file__).parent)

        assert constants["judge.py:UNGUARDED_BUDGET_MS"] == UNGUARDED_BUDGET_MS
        assert constants["judge.py:GUARDED_BUDGET_MS"] == GUARDED_BUDGET_MS

    def test_accuracy_may_not_fall_at_all(self, tmp_path) -> None:
        """Accuracy is priority one, so there is no tolerance band on it."""
        baseline = {"accuracy": {"ocr-density-160": 0.9975}}

        verdicts = check_regressions(baseline, [accuracy_claim()], {})

        assert any(v.outcome == "FAIL" and "0.9975 -> 0.9950" in v.reason for v in verdicts)

    def test_latency_creeping_past_the_tolerance_is_rejected(self) -> None:
        baseline = {"latency_p95_ms": {"tap-item": 10.0}}
        crept = latency_claim(durations_ms=[20.0] * 40)

        verdicts = check_regressions(baseline, [crept], {})

        assert any(v.outcome == "FAIL" and "p95" in v.reason for v in verdicts)

    def test_jitter_inside_the_tolerance_is_not_a_regression(self) -> None:
        """An emulator that is 10% slower this afternoon has not regressed."""
        baseline = {"latency_p95_ms": {"tap-item": 10.0}}
        jittery = latency_claim(durations_ms=[11.0] * 40)

        assert all(v.outcome == "PASS" for v in check_regressions(baseline, [jittery], {}))

    def test_a_baseline_records_what_may_not_regress(self, tmp_path) -> None:
        root = tree(tmp_path, m="MIN_SCORE = 0.72\n")
        results = results_dir(
            tmp_path, [accuracy_claim(), latency_claim()], **{"run.json": "{}"}
        )

        recorded = write_baseline(root, results, tmp_path / "baseline.json")

        assert recorded["constants"] == {"m.py:MIN_SCORE": 0.72}
        assert recorded["accuracy"] == {"ocr-density-160": 0.995}
        assert recorded["latency_p95_ms"] == {"tap-item": 10.0}
        assert json.loads((tmp_path / "baseline.json").read_text())["accuracy"]

    def test_no_baseline_means_unproven(self, tmp_path) -> None:
        results = results_dir(tmp_path, [accuracy_claim()], **{"run.json": "{}"})

        report = judge(tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results)

        assert any(
            v.check == "constants" and v.outcome == "UNPROVEN" for v in report.verdicts
        )


class TestProgress:
    def test_a_track_that_never_reported_is_rejected(self, tmp_path) -> None:
        results = results_dir(tmp_path, [accuracy_claim()], **{"run.json": "{}"})

        verdict = check_progress(results, [accuracy_claim()], ("plate-geometry",))

        assert verdict.outcome == "FAIL"
        assert verdict.evidence == ("plate-geometry",)

    def test_results_nobody_has_touched_are_stalled(self, tmp_path) -> None:
        results = results_dir(tmp_path, [accuracy_claim()], **{"run.json": "{}"})
        stale = time.time() - 24 * 3600
        for path in results.iterdir():
            os.utime(path, (stale, stale))

        assert check_progress(results, [accuracy_claim()], ()).outcome == "FAIL"

    def test_a_results_directory_with_no_claims_is_rejected(self, tmp_path) -> None:
        results = tmp_path / "results"
        results.mkdir()

        report = judge(tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results)

        assert any(v.check == "claims" and v.outcome == "FAIL" for v in report.verdicts)

    def test_a_claims_file_that_is_not_a_list_raises(self, tmp_path) -> None:
        results = tmp_path / "results"
        results.mkdir()
        (results / "claims.json").write_text('{"id": "one"}', encoding="utf-8")

        with pytest.raises(JudgeError):
            judge(tree(tmp_path, a="X = 1\n"), roster=ROSTER, results=results)


class TestReport:
    def test_an_empty_report_is_not_an_accepted_one(self) -> None:
        """Nothing checked is not the same as nothing wrong."""
        assert not Report().ok

    def test_one_unproven_verdict_fails_the_whole_report(self) -> None:
        report = Report(
            [
                Verdict("a", "PASS", "measured"),
                Verdict("b", "UNPROVEN", "could not look"),
            ]
        )

        assert not report.ok
        assert report.text().startswith("REJECTED")

    def test_a_report_carries_the_reasoning_for_every_verdict(self) -> None:
        """The final report quotes this text, so a verdict has to say what it
        looked at and where."""
        report = Report(
            [Verdict("item_special_cases", "FAIL", "1 case", ("grid.py:33 bucket",))]
        )

        assert "grid.py:33 bucket" in report.text()

    def test_all_pass_is_accepted(self) -> None:
        assert Report([Verdict("a", "PASS", "measured")]).ok


def test_a_catalogue_with_no_names_raises(tmp_path) -> None:
    catalogue = tmp_path / "catalogue.json"
    catalogue.write_text("[]", encoding="utf-8")

    with pytest.raises(JudgeError):
        load_roster(catalogue)


def test_a_roster_is_normalized_the_way_the_matcher_normalizes(tmp_path) -> None:
    """Judge and matcher have to agree on when two spellings are one item, or a
    special case written in the spelling OCR produces would go unseen. Both of
    these fold to one roster key, exactly as they do inside the matcher."""
    rosters = []
    for spelling in ("Default Knife", "DefauitKnife"):
        catalogue = tmp_path / f"{spelling}.json"
        catalogue.write_text(
            json.dumps([{"inGameName": spelling}]), encoding="utf-8"
        )
        rosters.append(load_roster(catalogue))

    assert rosters[0] == rosters[1]
