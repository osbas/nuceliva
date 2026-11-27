"""DNA sequence metrics and translation."""

from dataclasses import dataclass
from io import StringIO

import Bio
from Bio import SeqIO
from Bio.Align import PairwiseAligner
from Bio.Seq import Seq
from Bio.SeqUtils import nt_search

from app.provenance import AnalysisProvenance, build_provenance

MAX_SEQUENCE_LENGTH = 10_000
MAX_ALIGNMENT_SEQUENCE_LENGTH = 1_000
MAX_SEQUENCE_WINDOWS = 1_000
MAX_MOTIF_OCCURRENCES = 1_000
MAX_WINDOW_SIZE = 5_000
MAX_WINDOW_STEP = 5_000
IUPAC_DNA_BASES = "ACGTRYSWKMBDHVN"


@dataclass(frozen=True)
class SequenceAnalysis:
    """Computed metrics and translations for a DNA sequence."""

    gc_content: float
    reverse_complement: str
    protein: str
    warning: str | None
    provenance: AnalysisProvenance
    record_id: str | None = None
    description: str | None = None


@dataclass(frozen=True)
class OpenReadingFrame:
    """A complete start-to-stop ORF using 1-based inclusive coordinates."""

    strand: str
    frame: int
    start: int
    end: int
    protein: str


@dataclass(frozen=True)
class SequenceFeatures:
    """Six-frame translations and bounded ORF annotations."""

    frames: dict[str, str]
    open_reading_frames: list[OpenReadingFrame]
    orfs_truncated: bool


@dataclass(frozen=True)
class GCWindow:
    """GC percentage for a 1-based inclusive sequence interval."""

    start: int
    end: int
    gc_content: float
    is_partial: bool


@dataclass(frozen=True)
class MotifOccurrence:
    """A 1-based inclusive motif location on one DNA strand."""

    start: int
    end: int
    strand: str


@dataclass(frozen=True)
class SequenceExploration:
    """Windowed GC measurements and bounded motif search results."""

    windows: list[GCWindow]
    windows_truncated: bool
    motif: str | None
    motif_occurrences: list[MotifOccurrence]
    motifs_truncated: bool


@dataclass(frozen=True)
class PairwiseAlignment:
    """Global alignment with explicit counts and identity percentage."""

    aligned_sequence_a: str
    aligned_sequence_b: str
    score: float
    matches: int
    mismatches: int
    gaps: int
    identity_percent: float


def _normalize_dna(sequence: str) -> str:
    normalized = sequence.upper()
    if not normalized:
        raise ValueError("DNA sequence must not be empty.")
    if len(normalized) > MAX_SEQUENCE_LENGTH:
        raise ValueError(f"DNA sequence must not exceed {MAX_SEQUENCE_LENGTH} bases.")
    if any(base not in "ACGT" for base in normalized):
        raise ValueError("DNA sequence may contain only A, C, G, and T.")
    return normalized


def _parse_dna_input(sequence: str) -> tuple[str, str | None, str | None]:
    if not sequence.lstrip().startswith(">"):
        return _normalize_dna(sequence), None, None

    records = list(SeqIO.parse(StringIO(sequence), "fasta"))
    if len(records) != 1:
        raise ValueError("FASTA input must contain exactly one record.")

    record = records[0]
    if len(record.description) > 500:
        raise ValueError("FASTA description must not exceed 500 characters.")
    normalized = _normalize_dna(str(record.seq))
    return normalized, record.id, record.description


def analyze_sequence(sequence: str) -> SequenceAnalysis:
    """Calculate GC percentage, reverse complement, and protein sequence."""
    normalized, record_id, description = _parse_dna_input(sequence)
    dna = Seq(normalized)
    gc_content = (normalized.count("G") + normalized.count("C")) / len(normalized) * 100
    ignored_bases = len(dna) % 3
    complete_codon_length = len(dna) - ignored_bases
    warning = None
    if ignored_bases == 1:
        warning = "Se ignoró 1 base final por no completar un codón."
    elif ignored_bases:
        warning = f"Se ignoraron {ignored_bases} bases finales por no completar un codón."

    return SequenceAnalysis(
        gc_content=round(gc_content, 3),
        reverse_complement=str(dna.reverse_complement()),
        protein=str(dna[:complete_codon_length].translate(to_stop=False)),
        warning=warning,
        provenance=build_provenance(
            tool_name="Biopython",
            tool_version=Bio.__version__,
            method="GC percentage, reverse complement, and standard-code translation.",
            parameters={
                "genetic_code_table": 1,
                "input_alphabet": "ACGT",
                "incomplete_terminal_codon": "ignored",
            },
            references=["https://biopython.org/docs/latest/Tutorial/"],
        ),
        record_id=record_id,
        description=description,
    )


def analyze_sequence_features(sequence: str) -> SequenceFeatures:
    """Translate all six frames and find complete start-to-stop ORFs."""
    normalized, _, _ = _parse_dna_input(sequence)
    dna = Seq(normalized)
    oriented_sequences = (
        ("+", dna),
        ("-", dna.reverse_complement()),
    )
    frames: dict[str, str] = {}
    orfs: list[OpenReadingFrame] = []
    max_orfs = 100
    found_more_orfs = False

    for strand, oriented_dna in oriented_sequences:
        for offset in range(3):
            coding_length = len(oriented_dna[offset:])
            coding_length -= coding_length % 3
            translated = str(oriented_dna[offset : offset + coding_length].translate())
            frames[f"{strand}{offset + 1}"] = translated

            for start_index, amino_acid in enumerate(translated):
                if amino_acid != "M":
                    continue
                stop_index = translated.find("*", start_index + 1)
                if stop_index < 0:
                    continue

                oriented_start = offset + start_index * 3
                oriented_end = offset + (stop_index + 1) * 3
                if strand == "+":
                    start, end = oriented_start + 1, oriented_end
                else:
                    start = len(normalized) - oriented_end + 1
                    end = len(normalized) - oriented_start

                if len(orfs) >= max_orfs:
                    found_more_orfs = True
                else:
                    orfs.append(
                        OpenReadingFrame(
                            strand=strand,
                            frame=(offset + 1) if strand == "+" else -(offset + 1),
                            start=start,
                            end=end,
                            protein=translated[start_index:stop_index],
                        )
                    )

    return SequenceFeatures(
        frames=frames,
        open_reading_frames=orfs,
        orfs_truncated=found_more_orfs,
    )


def explore_sequence(
    sequence: str,
    window_size: int,
    step: int,
    motif: str | None,
) -> SequenceExploration:
    """Calculate windowed GC and search a motif on both DNA strands."""
    if not 1 <= window_size <= MAX_WINDOW_SIZE:
        raise ValueError(f"Window size must be between 1 and {MAX_WINDOW_SIZE}.")
    if not 1 <= step <= MAX_WINDOW_STEP:
        raise ValueError(f"Window step must be between 1 and {MAX_WINDOW_STEP}.")
    normalized, _, _ = _parse_dna_input(sequence)
    window_starts = range(0, len(normalized), step)
    windows: list[GCWindow] = []
    for offset in list(window_starts)[:MAX_SEQUENCE_WINDOWS]:
        window = normalized[offset : offset + window_size]
        gc_count = window.count("G") + window.count("C")
        windows.append(
            GCWindow(
                start=offset + 1,
                end=offset + len(window),
                gc_content=round(gc_count / len(window) * 100, 3),
                is_partial=len(window) < window_size,
            )
        )

    motif_occurrences: list[MotifOccurrence] = []
    motifs_truncated = False
    normalized_motif = motif.upper() if motif else None
    if normalized_motif:
        if len(normalized_motif) > 50:
            raise ValueError("Motif must not exceed 50 symbols.")
        if any(base not in IUPAC_DNA_BASES for base in normalized_motif):
            raise ValueError("Motif may contain only IUPAC DNA symbols.")

        reverse_motif = str(Seq(normalized_motif).reverse_complement())
        strand_motifs = (("+", normalized_motif), ("-", reverse_motif))
        matches = [
            MotifOccurrence(
                start=int(position) + 1,
                end=int(position) + len(normalized_motif),
                strand=strand,
            )
            for strand, strand_motif in strand_motifs
            for position in nt_search(normalized, strand_motif)[1:]
        ]
        matches.sort(key=lambda hit: (hit.start, hit.strand))
        motifs_truncated = len(matches) > MAX_MOTIF_OCCURRENCES
        motif_occurrences = matches[:MAX_MOTIF_OCCURRENCES]

    return SequenceExploration(
        windows=windows,
        windows_truncated=len(window_starts) > MAX_SEQUENCE_WINDOWS,
        motif=normalized_motif,
        motif_occurrences=motif_occurrences,
        motifs_truncated=motifs_truncated,
    )


def align_sequences(sequence_a: str, sequence_b: str) -> PairwiseAlignment:
    """Globally align two DNA sequences using fixed match/mismatch/gap scores."""
    normalized_a, _, _ = _parse_dna_input(sequence_a)
    normalized_b, _, _ = _parse_dna_input(sequence_b)
    for sequence in (normalized_a, normalized_b):
        if len(sequence) > MAX_ALIGNMENT_SEQUENCE_LENGTH:
            raise ValueError(
                "Pairwise alignment is limited to "
                f"{MAX_ALIGNMENT_SEQUENCE_LENGTH} bases per sequence."
            )

    aligner = PairwiseAligner()
    aligner.mode = "global"
    aligner.match_score = 1
    aligner.mismatch_score = -1
    aligner.open_gap_score = -1
    aligner.extend_gap_score = -1

    alignment = aligner.align(normalized_a, normalized_b)[0]
    aligned_a = str(alignment[0])
    aligned_b = str(alignment[1])
    matches = 0
    mismatches = 0
    gaps = 0
    for base_a, base_b in zip(aligned_a, aligned_b, strict=True):
        if base_a == "-" or base_b == "-":
            gaps += 1
        elif base_a == base_b:
            matches += 1
        else:
            mismatches += 1
    alignment_length = len(aligned_a)

    return PairwiseAlignment(
        aligned_sequence_a=aligned_a,
        aligned_sequence_b=aligned_b,
        score=round(alignment.score, 3),
        matches=matches,
        mismatches=mismatches,
        gaps=gaps,
        identity_percent=round(matches / alignment_length * 100, 3),
    )
