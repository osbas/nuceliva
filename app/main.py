"""FastAPI endpoints for Nuceliva."""

import os
from dataclasses import asdict
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator

from app.chem import analyze_smiles, compare_smiles, find_substructures
from app.provenance import AnalysisProvenance
from app.seq import (
    MAX_ALIGNMENT_SEQUENCE_LENGTH,
    MAX_SEQUENCE_LENGTH,
    MAX_WINDOW_SIZE,
    MAX_WINDOW_STEP,
    align_sequences,
    analyze_sequence,
    analyze_sequence_features,
    explore_sequence,
)
from app.tutor import (
    TutorNotConfiguredError,
    TutorProviderError,
    TutorRateLimitError,
    answer_question,
)

STATIC_DIR = Path(__file__).resolve().parents[1] / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title="Nuceliva",
    description="Plataforma educativa para explorar química molecular y bioinformática.",
)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class MoleculeRequest(BaseModel):
    """Input model for molecular descriptor calculation."""

    smiles: str = Field(min_length=1, max_length=500)


class MoleculeResponse(BaseModel):
    """Molecular descriptors and structure depiction."""

    canonical_smiles: str
    molecular_formula: str
    molecular_weight: float
    logp: float
    h_bond_donors: int
    h_bond_acceptors: int
    tpsa: float
    rotatable_bonds: int
    lipinski_rule_of_five_pass: bool
    lipinski_violations: int
    svg: str
    provenance: AnalysisProvenance


class MoleculeCompareRequest(BaseModel):
    """Input model for molecular similarity."""

    smiles_a: str = Field(min_length=1, max_length=500)
    smiles_b: str = Field(min_length=1, max_length=500)


class MoleculeCompareResponse(BaseModel):
    """Fingerprint-based molecular similarity result."""

    canonical_smiles_a: str
    canonical_smiles_b: str
    tanimoto_similarity: float
    fingerprint: str


class MoleculeSubstructureRequest(BaseModel):
    """Input model for a bounded SMARTS search."""

    target_smiles: str = Field(min_length=1, max_length=500)
    query_smarts: str = Field(min_length=1, max_length=200)


class MoleculeSubstructureResponse(BaseModel):
    """SMARTS query matches with 1-based atom indices."""

    canonical_smiles: str
    query_smarts: str
    is_match: bool
    atom_matches: list[list[int]]
    matches_truncated: bool


class SequenceRequest(BaseModel):
    """Input model for DNA analysis."""

    sequence: str = Field(min_length=1, max_length=2 * MAX_SEQUENCE_LENGTH)


class SequenceResponse(BaseModel):
    """DNA sequence analysis results."""

    gc_content: float
    reverse_complement: str
    protein: str
    warning: str | None
    provenance: AnalysisProvenance
    record_id: str | None = None
    description: str | None = None


class OpenReadingFrameResponse(BaseModel):
    """A complete translated ORF and its sequence coordinates."""

    strand: str
    frame: int
    start: int
    end: int
    protein: str


class SequenceFeaturesResponse(BaseModel):
    """Six reading frames and bounded ORF results."""

    frames: dict[str, str]
    open_reading_frames: list[OpenReadingFrameResponse]
    orfs_truncated: bool


class SequenceExploreRequest(BaseModel):
    """Input model for windowed GC and motif search."""

    sequence: str = Field(min_length=1, max_length=2 * MAX_SEQUENCE_LENGTH)
    window_size: int = Field(default=100, ge=1, le=MAX_WINDOW_SIZE)
    step: int = Field(default=100, ge=1, le=MAX_WINDOW_STEP)
    motif: str | None = Field(default=None, min_length=1, max_length=50)


class GCWindowResponse(BaseModel):
    """GC percentage for a 1-based inclusive sequence interval."""

    start: int
    end: int
    gc_content: float
    is_partial: bool


class MotifOccurrenceResponse(BaseModel):
    """A 1-based inclusive motif location on one DNA strand."""

    start: int
    end: int
    strand: str


class SequenceExploreResponse(BaseModel):
    """Windowed GC measurements and bounded motif search results."""

    windows: list[GCWindowResponse]
    windows_truncated: bool
    motif: str | None
    motif_occurrences: list[MotifOccurrenceResponse]
    motifs_truncated: bool


class PairwiseAlignmentRequest(BaseModel):
    """Input model for a bounded global DNA alignment."""

    sequence_a: str = Field(min_length=1, max_length=2 * MAX_ALIGNMENT_SEQUENCE_LENGTH)
    sequence_b: str = Field(min_length=1, max_length=2 * MAX_ALIGNMENT_SEQUENCE_LENGTH)


class PairwiseAlignmentResponse(BaseModel):
    """Aligned sequences, score, and identity counts."""

    aligned_sequence_a: str
    aligned_sequence_b: str
    score: float
    matches: int
    mismatches: int
    gaps: int
    identity_percent: float


class TutorRequest(BaseModel):
    """Input model for an optional Groq-powered learning question."""

    model_config = {"extra": "forbid"}

    question: str = Field(min_length=1, max_length=1_000)
    lesson_id: Literal["molecule-basics", "dna-basics", "similarity"]
    biomolecular_context: str | None = Field(default=None, max_length=3_000)
    consent_to_send_context: bool = False

    @model_validator(mode="after")
    def require_consent_for_biomolecular_context(self) -> "TutorRequest":
        if self.biomolecular_context and not self.consent_to_send_context:
            raise ValueError("Se requiere consentimiento para compartir la muestra con el tutor.")
        return self


class TutorResponse(BaseModel):
    """Educational answer and its curated references."""

    answer: str
    model: str
    sources: list[str]
    disclaimer: str


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    """Serve the web interface."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health")
def health() -> dict[str, str]:
    """Report that the service is running."""
    return {"status": "ok"}


@app.post("/molecule", response_model=MoleculeResponse)
def molecule(request: MoleculeRequest) -> MoleculeResponse:
    """Analyze a SMILES string and render its 2D structure."""
    try:
        result = analyze_smiles(request.smiles)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return MoleculeResponse(**asdict(result))


@app.post("/molecule/compare", response_model=MoleculeCompareResponse)
def molecule_compare(request: MoleculeCompareRequest) -> MoleculeCompareResponse:
    """Compare two molecules with Morgan fingerprints."""
    try:
        result = compare_smiles(request.smiles_a, request.smiles_b)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return MoleculeCompareResponse(**asdict(result))


@app.post("/molecule/substructure", response_model=MoleculeSubstructureResponse)
def molecule_substructure(
    request: MoleculeSubstructureRequest,
) -> MoleculeSubstructureResponse:
    """Search a target molecule for a SMARTS pattern."""
    try:
        result = find_substructures(request.target_smiles, request.query_smarts)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return MoleculeSubstructureResponse(**asdict(result))


@app.post("/sequence", response_model=SequenceResponse)
def sequence(request: SequenceRequest) -> SequenceResponse:
    """Analyze a DNA sequence and translate it to protein."""
    try:
        result = analyze_sequence(request.sequence)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return SequenceResponse(**asdict(result))


@app.post("/sequence/features", response_model=SequenceFeaturesResponse)
def sequence_features(request: SequenceRequest) -> SequenceFeaturesResponse:
    """Translate all six frames and annotate complete ORFs."""
    try:
        result = analyze_sequence_features(request.sequence)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return SequenceFeaturesResponse(**asdict(result))


@app.post("/sequence/explore", response_model=SequenceExploreResponse)
def sequence_explore(request: SequenceExploreRequest) -> SequenceExploreResponse:
    """Calculate windowed GC percentages and search IUPAC motifs."""
    try:
        result = explore_sequence(
            sequence=request.sequence,
            window_size=request.window_size,
            step=request.step,
            motif=request.motif,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return SequenceExploreResponse(**asdict(result))


@app.post("/sequence/align", response_model=PairwiseAlignmentResponse)
def sequence_align(request: PairwiseAlignmentRequest) -> PairwiseAlignmentResponse:
    """Globally align two bounded DNA sequences."""
    try:
        result = align_sequences(request.sequence_a, request.sequence_b)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return PairwiseAlignmentResponse(**asdict(result))


@app.post("/tutor", response_model=TutorResponse)
def tutor(request: TutorRequest) -> TutorResponse:
    """Answer an educational question using Groq when explicitly requested."""
    try:
        result = answer_question(
            question=request.question,
            lesson_id=request.lesson_id,
            biomolecular_context=request.biomolecular_context,
            consent_to_send_context=request.consent_to_send_context,
        )
    except TutorNotConfiguredError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except TutorRateLimitError as error:
        raise HTTPException(status_code=429, detail=str(error)) from error
    except TutorProviderError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return TutorResponse(**asdict(result))


app.mount("/", StaticFiles(directory=str(STATIC_DIR)), name="frontend-assets")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8080")),
    )
