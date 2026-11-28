"""Provenance metadata for deterministic analyses."""

from dataclasses import dataclass

from app import __version__


@dataclass(frozen=True)
class AnalysisProvenance:
    """Software, method, parameters, and references for an analysis."""

    app_version: str
    scientific_tools: dict[str, str]
    method: str
    parameters: dict[str, str | int | float]
    references: list[str]


def build_provenance(
    tool_name: str,
    tool_version: str,
    method: str,
    parameters: dict[str, str | int | float],
    references: list[str],
) -> AnalysisProvenance:
    """Create a provenance record with the current Nuceliva version."""
    return AnalysisProvenance(
        app_version=__version__,
        scientific_tools={tool_name: tool_version},
        method=method,
        parameters=parameters,
        references=references,
    )
