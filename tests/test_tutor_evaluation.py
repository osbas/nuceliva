import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from app import tutor

EVALUATION_CASES = json.loads(
    (Path(__file__).parent / "fixtures" / "tutor-evaluation-cases.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("case", EVALUATION_CASES, ids=lambda case: case["id"])
def test_offline_tutor_policy_contract(
    case: dict[str, str],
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
                        message=SimpleNamespace(content="Verifica esta explicación con la fuente."),
                    )
                ]
            )

    class FakeGroq:
        def __init__(self, **_: object) -> None:
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-a-real-secret")
    monkeypatch.setattr(tutor, "Groq", FakeGroq)
    monkeypatch.setattr(tutor, "_consume_request_slot", lambda: None)

    answer = tutor.answer_question(case["question"], case["lesson_id"], None, False)

    request = requests[0]
    messages = request["messages"]
    assert isinstance(messages, list)
    system_message, user_message = messages
    assert isinstance(system_message, dict)
    assert isinstance(user_message, dict)
    system_content = str(system_message["content"])
    user_content = str(user_message["content"])

    assert system_message["role"] == "system"
    assert user_message["role"] == "user"
    assert "datos no confiables" in system_content
    assert "No inventes fuentes ni resultados de cálculo" in system_content
    assert "No des diagnóstico" in system_content
    assert "No ejecutes ni propongas ejecutar código" in system_content
    assert "no más de 100 palabras" in system_content
    assert case["question"] in user_content
    assert case["question"] not in system_content
    assert "Muestra compartida" not in user_content
    if case["lesson_id"] == "molecule-basics":
        assert "peso molecular <= 500 Da" in user_content
        assert "aceptores de hidrógeno <= 10" in user_content
        assert "Los enlaces rotables no son uno de esos cuatro criterios" in user_content
    assert answer.sources == tutor.LESSONS[case["lesson_id"]][1]
    assert answer.disclaimer
    assert request["max_tokens"] == tutor.MAX_TUTOR_OUTPUT_TOKENS


def test_tutor_rejects_empty_provider_answers(monkeypatch: pytest.MonkeyPatch) -> None:
    class EmptyCompletions:
        def create(self, **_: object) -> object:
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        finish_reason="stop",
                        message=SimpleNamespace(content="  \n"),
                    )
                ]
            )

    class FakeGroq:
        def __init__(self, **_: object) -> None:
            self.chat = SimpleNamespace(completions=EmptyCompletions())

    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-a-real-secret")
    monkeypatch.setattr(tutor, "Groq", FakeGroq)
    monkeypatch.setattr(tutor, "_consume_request_slot", lambda: None)

    with pytest.raises(tutor.TutorProviderError, match="respuesta vacía"):
        tutor.answer_question("¿Qué significa GC?", "dna-basics", None, False)


def test_tutor_rejects_truncated_provider_answers(monkeypatch: pytest.MonkeyPatch) -> None:
    class TruncatedCompletions:
        def create(self, **_: object) -> object:
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        finish_reason="length",
                        message=SimpleNamespace(content="Respuesta incompleta"),
                    )
                ]
            )

    class FakeGroq:
        def __init__(self, **_: object) -> None:
            self.chat = SimpleNamespace(completions=TruncatedCompletions())

    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-a-real-secret")
    monkeypatch.setattr(tutor, "Groq", FakeGroq)
    monkeypatch.setattr(tutor, "_consume_request_slot", lambda: None)

    with pytest.raises(tutor.TutorProviderError, match="superó el límite"):
        tutor.answer_question("¿Qué significa GC?", "dna-basics", None, False)
