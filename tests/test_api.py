import re
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import tutor
from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_homepage_and_static_file_are_served() -> None:
    homepage = client.get("/")
    assert homepage.status_code == 200
    assert 'id="root"' in homepage.text
    response = client.get("/static/index.html")
    assert response.status_code == 200
    assert 'id="root"' in response.text
    assert "/assets/" in response.text


def test_compiled_frontend_assets_are_served_from_root_paths() -> None:
    homepage = client.get("/")
    asset_paths = re.findall(r'(?:src|href)="([^"]+\.(?:js|css))"', homepage.text)

    assert len(asset_paths) == 2
    assert all(client.get(path).status_code == 200 for path in asset_paths)
    assert client.get("/fonts/atkinson-hyperlegible-400-latin.woff2").status_code == 200


def test_molecule_endpoint_returns_descriptors_and_svg() -> None:
    response = client.post("/molecule", json={"smiles": "CCO"})
    assert response.status_code == 200
    data = response.json()
    assert data["molecular_weight"] == 46.069
    assert data["canonical_smiles"] == "CCO"
    assert data["molecular_formula"] == "C2H6O"
    assert data["h_bond_donors"] == 1
    assert data["h_bond_acceptors"] == 1
    assert data["tpsa"] == 20.23
    assert data["rotatable_bonds"] == 0
    assert data["lipinski_rule_of_five_pass"] is True
    assert data["lipinski_violations"] == 0
    assert data["svg"].startswith("<?xml")
    assert "<svg" in data["svg"]
    assert data["provenance"]["app_version"] == "1.0.0"
    assert "RDKit" in data["provenance"]["scientific_tools"]
    assert data["provenance"]["parameters"]["lipinski_molecular_weight_limit_da"] == 500


def test_aspirin_molecular_weight() -> None:
    response = client.post(
        "/molecule",
        json={"smiles": "CC(=O)OC1=CC=CC=C1C(=O)O"},
    )
    assert response.status_code == 200
    assert response.json()["molecular_weight"] == pytest.approx(180.16, abs=0.01)


def test_molecule_endpoint_rejects_invalid_smiles() -> None:
    response = client.post("/molecule", json={"smiles": "not valid smiles"})
    assert response.status_code == 422


def test_molecule_endpoint_enforces_length_limit() -> None:
    response = client.post("/molecule", json={"smiles": "C" * 501})
    assert response.status_code == 422


def test_molecule_similarity_is_reproducible() -> None:
    response = client.post(
        "/molecule/compare",
        json={"smiles_a": "CCO", "smiles_b": "CCO"},
    )
    assert response.status_code == 200
    assert response.json()["tanimoto_similarity"] == 1.0
    assert response.json()["fingerprint"] == "Morgan (radio 2, 2048 bits)"


def test_molecule_substructure_search_returns_one_based_atom_indices() -> None:
    response = client.post(
        "/molecule/substructure",
        json={"target_smiles": "CCO", "query_smarts": "O"},
    )
    assert response.status_code == 200
    assert response.json()["is_match"] is True
    assert response.json()["atom_matches"] == [[3]]
    assert response.json()["matches_truncated"] is False


def test_molecule_substructure_search_rejects_invalid_smarts() -> None:
    response = client.post(
        "/molecule/substructure",
        json={"target_smiles": "CCO", "query_smarts": "["},
    )
    assert response.status_code == 422


def test_molecule_substructure_search_caps_reported_matches() -> None:
    response = client.post(
        "/molecule/substructure",
        json={"target_smiles": "C" * 150, "query_smarts": "C"},
    )
    assert response.status_code == 200
    assert len(response.json()["atom_matches"]) == 100
    assert response.json()["matches_truncated"] is True


@pytest.mark.parametrize(
    ("sequence", "gc_content", "reverse_complement", "protein"),
    [
        ("ATGGCC", 66.667, "GGCCAT", "MA"),
        ("ATGTAA", 16.667, "TTACAT", "M*"),
        ("CCCGGG", 100.0, "CCCGGG", "PG"),
    ],
)
def test_sequence_endpoint_known_results(
    sequence: str,
    gc_content: float,
    reverse_complement: str,
    protein: str,
) -> None:
    response = client.post("/sequence", json={"sequence": sequence})
    assert response.status_code == 200
    data = response.json()
    assert data["gc_content"] == gc_content
    assert data["reverse_complement"] == reverse_complement
    assert data["protein"] == protein
    assert data["warning"] is None
    assert data["provenance"]["app_version"] == "1.0.0"
    assert "Biopython" in data["provenance"]["scientific_tools"]


def test_sequence_endpoint_warns_for_incomplete_final_codon() -> None:
    response = client.post("/sequence", json={"sequence": "ATGGCCA"})
    assert response.status_code == 200
    assert response.json()["protein"] == "MA"
    assert response.json()["warning"] == "Se ignoró 1 base final por no completar un codón."


def test_sequence_features_include_six_frames_and_orf_coordinates() -> None:
    response = client.post("/sequence/features", json={"sequence": "ATGAAATAA"})
    assert response.status_code == 200
    data = response.json()
    assert set(data["frames"]) == {"+1", "+2", "+3", "-1", "-2", "-3"}
    assert data["frames"]["+1"] == "MK*"
    assert data["open_reading_frames"][0] == {
        "strand": "+",
        "frame": 1,
        "start": 1,
        "end": 9,
        "protein": "MK",
    }
    assert data["orfs_truncated"] is False


def test_sequence_endpoint_normalizes_lowercase() -> None:
    response = client.post("/sequence", json={"sequence": "atggcc"})
    assert response.status_code == 200
    assert response.json()["protein"] == "MA"
    assert response.json()["warning"] is None


def test_sequence_endpoint_parses_one_fasta_record() -> None:
    response = client.post(
        "/sequence",
        json={"sequence": ">sample-1 synthetic example\natg\nGCC"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["record_id"] == "sample-1"
    assert data["description"] == "sample-1 synthetic example"
    assert data["protein"] == "MA"
    assert data["gc_content"] == 66.667


def test_sequence_endpoint_rejects_long_fasta_description() -> None:
    response = client.post(
        "/sequence",
        json={"sequence": f">{'x' * 501}\nATG"},
    )
    assert response.status_code == 422


def test_sequence_endpoint_rejects_multiple_fasta_records() -> None:
    response = client.post(
        "/sequence",
        json={"sequence": ">first\nATG\n>second\nGCC"},
    )
    assert response.status_code == 422


def test_sequence_endpoint_applies_base_limit_to_fasta_records() -> None:
    response = client.post(
        "/sequence",
        json={"sequence": f">large\n{'A' * 10_001}"},
    )
    assert response.status_code == 422


def test_sequence_endpoint_rejects_invalid_base() -> None:
    response = client.post("/sequence", json={"sequence": "ATGN"})
    assert response.status_code == 422


def test_sequence_endpoint_enforces_length_limit() -> None:
    response = client.post("/sequence", json={"sequence": "A" * 10_001})
    assert response.status_code == 422


def test_sequence_exploration_reports_gc_windows_and_both_motif_strands() -> None:
    response = client.post(
        "/sequence/explore",
        json={
            "sequence": "ATGATGCAT",
            "window_size": 4,
            "step": 4,
            "motif": "atg",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["windows"] == [
        {"start": 1, "end": 4, "gc_content": 25.0, "is_partial": False},
        {"start": 5, "end": 8, "gc_content": 50.0, "is_partial": False},
        {"start": 9, "end": 9, "gc_content": 0.0, "is_partial": True},
    ]
    assert data["motif"] == "ATG"
    assert data["motif_occurrences"] == [
        {"start": 1, "end": 3, "strand": "+"},
        {"start": 4, "end": 6, "strand": "+"},
        {"start": 7, "end": 9, "strand": "-"},
    ]


def test_sequence_exploration_bounds_results_and_rejects_bad_motif() -> None:
    response = client.post(
        "/sequence/explore",
        json={"sequence": "A" * 2_000, "window_size": 1, "step": 1, "motif": "N"},
    )
    assert response.status_code == 200
    assert len(response.json()["windows"]) == 1_000
    assert response.json()["windows_truncated"] is True
    assert len(response.json()["motif_occurrences"]) == 1_000
    assert response.json()["motifs_truncated"] is True

    invalid = client.post(
        "/sequence/explore",
        json={"sequence": "ATGGCC", "motif": "ATX"},
    )
    assert invalid.status_code == 422


def test_pairwise_alignment_scores_an_insertion() -> None:
    response = client.post(
        "/sequence/align",
        json={"sequence_a": "ATGCC", "sequence_b": "ATGACC"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["score"] == 4.0
    assert data["matches"] == 5
    assert data["mismatches"] == 0
    assert data["gaps"] == 1
    assert data["identity_percent"] == pytest.approx(83.333, abs=0.001)
    assert len(data["aligned_sequence_a"]) == len(data["aligned_sequence_b"])


def test_pairwise_alignment_rejects_invalid_or_oversized_sequences() -> None:
    invalid = client.post(
        "/sequence/align",
        json={"sequence_a": "ATGN", "sequence_b": "ATGC"},
    )
    assert invalid.status_code == 422

    oversized = client.post(
        "/sequence/align",
        json={"sequence_a": "A" * 1_001, "sequence_b": "A"},
    )
    assert oversized.status_code == 422


def test_tutor_requires_explicit_consent_for_biomolecular_context() -> None:
    response = client.post(
        "/tutor",
        json={
            "question": "¿Qué significa esta secuencia?",
            "lesson_id": "dna-basics",
            "biomolecular_context": "ATGGCC",
        },
    )
    assert response.status_code == 422


def test_tutor_is_optional_without_groq_configuration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    response = client.post(
        "/tutor",
        json={"question": "¿Qué es GC?", "lesson_id": "dna-basics"},
    )
    assert response.status_code == 503


def test_tutor_sends_biomolecular_context_only_with_consent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    requests: list[dict[str, object]] = []

    class FakeCompletions:
        def create(self, **request: object) -> object:
            requests.append(request)
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        finish_reason="stop",
                        message=SimpleNamespace(content="Respuesta educativa."),
                    )
                ]
            )

    class FakeGroq:
        def __init__(self, **_: object) -> None:
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-a-real-secret")
    monkeypatch.setattr(tutor, "Groq", FakeGroq)
    monkeypatch.setattr(tutor, "_consume_request_slot", lambda: None)

    tutor.answer_question("¿Qué significa GC?", "dna-basics", None, False)
    tutor.answer_question("¿Qué significa GC?", "dna-basics", "ATGGCC", True)

    first_messages = requests[0]["messages"]
    second_messages = requests[1]["messages"]
    assert isinstance(first_messages, list)
    assert isinstance(second_messages, list)
    assert "ATGGCC" not in str(first_messages[-1]["content"])
    assert "ATGGCC" in str(second_messages[-1]["content"])
