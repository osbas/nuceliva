"""Molecular descriptors and 2D structure rendering."""

from dataclasses import dataclass
from threading import Lock

from rdkit import Chem, DataStructs, rdBase
from rdkit.Chem import (
    Crippen,
    Descriptors,
    Draw,
    Lipinski,
    rdFingerprintGenerator,
    rdMolDescriptors,
)

from app.provenance import AnalysisProvenance, build_provenance

MAX_SUBSTRUCTURE_MATCHES = 100
# RDKit parse logs are global and may echo input, so serialize their suppression.
_rdkit_parse_lock = Lock()


@dataclass(frozen=True)
class MoleculeAnalysis:
    """Computed descriptors, normalized identity, and 2D SVG depiction."""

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


@dataclass(frozen=True)
class MoleculeComparison:
    """Fingerprint-based molecular similarity result."""

    canonical_smiles_a: str
    canonical_smiles_b: str
    tanimoto_similarity: float
    fingerprint: str


@dataclass(frozen=True)
class MoleculeSubstructureSearch:
    """Bounded SMARTS substructure matches in a target molecule."""

    canonical_smiles: str
    query_smarts: str
    is_match: bool
    atom_matches: list[list[int]]
    matches_truncated: bool


def _parse_smiles(smiles: str) -> Chem.Mol:
    if not smiles.strip():
        raise ValueError("SMILES must not be empty.")

    with _rdkit_parse_lock:
        log_blocker = rdBase.BlockLogs()
        try:
            molecule = Chem.MolFromSmiles(smiles)
        finally:
            del log_blocker
    if molecule is None or molecule.GetNumAtoms() == 0:
        raise ValueError("Invalid SMILES string.")
    return molecule


def analyze_smiles(smiles: str) -> MoleculeAnalysis:
    """Calculate explainable descriptors and render a molecule from SMILES."""
    molecule = _parse_smiles(smiles)

    molecular_weight = Descriptors.MolWt(molecule)
    logp = Crippen.MolLogP(molecule)
    donors = Lipinski.NumHDonors(molecule)
    acceptors = Lipinski.NumHAcceptors(molecule)
    tpsa = rdMolDescriptors.CalcTPSA(molecule)
    rotatable_bonds = rdMolDescriptors.CalcNumRotatableBonds(molecule)
    violations = sum(
        (
            molecular_weight > 500,
            logp > 5,
            donors > 5,
            acceptors > 10,
        )
    )

    drawer = Draw.MolDraw2DSVG(400, 300)
    drawer.DrawMolecule(molecule)
    drawer.FinishDrawing()

    return MoleculeAnalysis(
        canonical_smiles=Chem.MolToSmiles(molecule, canonical=True),
        molecular_formula=rdMolDescriptors.CalcMolFormula(molecule),
        molecular_weight=round(molecular_weight, 3),
        logp=round(logp, 3),
        h_bond_donors=donors,
        h_bond_acceptors=acceptors,
        tpsa=round(tpsa, 3),
        rotatable_bonds=rotatable_bonds,
        lipinski_rule_of_five_pass=violations <= 1,
        lipinski_violations=violations,
        svg=drawer.GetDrawingText(),
        provenance=build_provenance(
            tool_name="RDKit",
            tool_version=rdBase.rdkitVersion,
            method="MolWt, MolLogP, hydrogen-bond counts, TPSA, rotatable bonds, and 2D depiction.",
            parameters={
                "lipinski_molecular_weight_limit_da": 500,
                "lipinski_logp_limit": 5,
                "lipinski_hbd_limit": 5,
                "lipinski_hba_limit": 10,
                "max_violations_for_pass": 1,
                "svg_size_px": "400x300",
            },
            references=["https://www.rdkit.org/docs/"],
        ),
    )


def compare_smiles(smiles_a: str, smiles_b: str) -> MoleculeComparison:
    """Compare two molecules using Morgan fingerprints and Tanimoto similarity."""
    molecule_a = _parse_smiles(smiles_a)
    molecule_b = _parse_smiles(smiles_b)
    generator = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=2048)
    fingerprint_a = generator.GetFingerprint(molecule_a)
    fingerprint_b = generator.GetFingerprint(molecule_b)

    return MoleculeComparison(
        canonical_smiles_a=Chem.MolToSmiles(molecule_a, canonical=True),
        canonical_smiles_b=Chem.MolToSmiles(molecule_b, canonical=True),
        tanimoto_similarity=round(
            DataStructs.TanimotoSimilarity(fingerprint_a, fingerprint_b),
            4,
        ),
        fingerprint="Morgan (radio 2, 2048 bits)",
    )


def find_substructures(target_smiles: str, query_smarts: str) -> MoleculeSubstructureSearch:
    """Find up to 100 unique SMARTS matches and report 1-based atom indices."""
    target = _parse_smiles(target_smiles)
    if not query_smarts.strip():
        raise ValueError("SMARTS query must not be empty.")

    with _rdkit_parse_lock:
        log_blocker = rdBase.BlockLogs()
        try:
            query = Chem.MolFromSmarts(query_smarts)
        finally:
            del log_blocker
    if query is None or query.GetNumAtoms() == 0:
        raise ValueError("Invalid SMARTS query.")

    matches = target.GetSubstructMatches(
        query,
        uniquify=True,
        maxMatches=MAX_SUBSTRUCTURE_MATCHES + 1,
    )
    atom_matches = []
    for match in matches[:MAX_SUBSTRUCTURE_MATCHES]:
        atom_matches.append([atom_index + 1 for atom_index in match])

    return MoleculeSubstructureSearch(
        canonical_smiles=Chem.MolToSmiles(target, canonical=True),
        query_smarts=query_smarts,
        is_match=bool(matches),
        atom_matches=atom_matches,
        matches_truncated=len(matches) > MAX_SUBSTRUCTURE_MATCHES,
    )
