import itertools
import json
from pathlib import Path

import pytest

from app.chem import analyze_smiles, compare_smiles, find_substructures
from app.seq import align_sequences, analyze_sequence, analyze_sequence_features, explore_sequence

REFERENCE_CASES = json.loads(
    (Path(__file__).parent / "fixtures" / "scientific-reference-cases.json").read_text(
        encoding="utf-8"
    )
)


@pytest.mark.parametrize(
    "case",
    REFERENCE_CASES["molecules"],
    ids=lambda case: case["id"],
)
def test_molecular_results_match_independent_formula_and_mass_references(
    case: dict[str, str | float],
) -> None:
    analysis = analyze_smiles(str(case["smiles"]))

    assert analysis.molecular_formula == case["formula"]
    assert analysis.molecular_weight == pytest.approx(
        case["molecular_weight_g_mol"],
        abs=0.01,
    )


@pytest.mark.parametrize(
    "case",
    REFERENCE_CASES["sequences"],
    ids=lambda case: case["id"],
)
def test_sequence_results_match_standard_code_reference_cases(
    case: dict[str, str | float | None],
) -> None:
    analysis = analyze_sequence(str(case["sequence"]))

    assert analysis.gc_content == case["gc_content_percent"]
    assert analysis.reverse_complement == case["reverse_complement"]
    assert analysis.protein == case["protein"]
    assert analysis.warning == case["warning"]


def test_sequence_invariants_for_all_short_unambiguous_inputs() -> None:
    complement = str.maketrans("ACGT", "TGCA")
    for length in range(1, 5):
        for bases in itertools.product("ACGT", repeat=length):
            sequence = "".join(bases)
            analysis = analyze_sequence(sequence)
            ignored_bases = length % 3
            if ignored_bases == 0:
                expected_warning = None
            elif ignored_bases == 1:
                expected_warning = "Se ignoró 1 base final por no completar un codón."
            else:
                expected_warning = "Se ignoraron 2 bases finales por no completar un codón."

            assert analysis.reverse_complement == sequence.translate(complement)[::-1]
            assert analysis.gc_content == round(
                (sequence.count("G") + sequence.count("C")) / length * 100,
                3,
            )
            assert len(analysis.protein) == length // 3
            assert analysis.warning == expected_warning


def test_complete_orf_coordinates_are_correct_on_reverse_strand() -> None:
    features = analyze_sequence_features("TTATTTCAT")

    reverse_orfs = [
        orf for orf in features.open_reading_frames if orf.strand == "-" and orf.frame == -1
    ]
    assert len(reverse_orfs) == 1
    assert (reverse_orfs[0].start, reverse_orfs[0].end, reverse_orfs[0].protein) == (
        1,
        9,
        "MK",
    )


def test_lipinski_rule_allows_one_violation_but_not_two() -> None:
    one_violation = analyze_smiles("C" * 16)
    multiple_violations = analyze_smiles("C" * 80)

    assert one_violation.lipinski_violations == 1
    assert one_violation.lipinski_rule_of_five_pass is True
    assert multiple_violations.lipinski_violations > 1
    assert multiple_violations.lipinski_rule_of_five_pass is False


def test_molecular_similarity_is_symmetric_and_uses_canonical_structure() -> None:
    forward = compare_smiles("OCC", "CCN")
    reverse = compare_smiles("CCN", "CCO")
    identical = compare_smiles("OCC", "CCO")

    assert forward.tanimoto_similarity == reverse.tanimoto_similarity
    assert forward.canonical_smiles_a == "CCO"
    assert forward.canonical_smiles_b == "CCN"
    assert identical.tanimoto_similarity == 1.0


def test_invalid_molecular_inputs_are_not_written_to_rdkit_logs(
    capfd: pytest.CaptureFixture[str],
) -> None:
    secret_like_smiles = "PRIVATE_SEQUENCE_ATGGCC"
    with pytest.raises(ValueError):
        analyze_smiles(secret_like_smiles)

    assert secret_like_smiles not in capfd.readouterr().err


def test_invalid_smarts_query_is_not_written_to_rdkit_logs(
    capfd: pytest.CaptureFixture[str],
) -> None:
    secret_like_query = "[PRIVATE_ATGGCC"
    with pytest.raises(ValueError):
        find_substructures("CCO", secret_like_query)

    assert secret_like_query not in capfd.readouterr().err


def test_iupac_motif_search_handles_ambiguous_symbols() -> None:
    result = explore_sequence("AAG", window_size=3, step=3, motif="NR")

    assert [(hit.start, hit.end, hit.strand) for hit in result.motif_occurrences] == [
        (1, 2, "+"),
        (2, 3, "+"),
    ]


def test_advanced_lab_results_match_synthetic_reference_vectors() -> None:
    substructure = REFERENCE_CASES["substructure_search"]
    search = find_substructures(substructure["target_smiles"], substructure["query_smarts"])
    assert search.atom_matches == substructure["expected_atom_matches"]

    exploration = REFERENCE_CASES["sequence_exploration"]
    result = explore_sequence(
        exploration["sequence"],
        window_size=exploration["window_size"],
        step=exploration["step"],
        motif=exploration["motif"],
    )
    assert [
        (window.start, window.end, window.gc_content, window.is_partial)
        for window in result.windows
    ] == [
        (window["start"], window["end"], window["gc_content"], window["is_partial"])
        for window in exploration["expected_windows"]
    ]
    assert [(hit.start, hit.end, hit.strand) for hit in result.motif_occurrences] == [
        (hit["start"], hit["end"], hit["strand"])
        for hit in exploration["expected_motif_occurrences"]
    ]

    alignment_case = REFERENCE_CASES["pairwise_alignment"]
    alignment = align_sequences(alignment_case["sequence_a"], alignment_case["sequence_b"])
    assert alignment.aligned_sequence_a == alignment_case["expected_aligned_a"]
    assert alignment.aligned_sequence_b == alignment_case["expected_aligned_b"]
    assert alignment.score == alignment_case["expected_score"]
    assert alignment.matches == alignment_case["expected_matches"]
    assert alignment.mismatches == alignment_case["expected_mismatches"]
    assert alignment.gaps == alignment_case["expected_gaps"]
    assert alignment.identity_percent == alignment_case["expected_identity_percent"]


def test_alignment_score_and_counts_agree_with_alignment_columns() -> None:
    alignment = align_sequences("ATGCC", "ATGACC")

    assert len(alignment.aligned_sequence_a) == len(alignment.aligned_sequence_b)
    assert alignment.aligned_sequence_a.replace("-", "") == "ATGCC"
    assert alignment.aligned_sequence_b.replace("-", "") == "ATGACC"
    assert alignment.matches + alignment.mismatches + alignment.gaps == len(
        alignment.aligned_sequence_a
    )
    assert alignment.score == alignment.matches - alignment.mismatches - alignment.gaps
