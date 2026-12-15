QUESTIONNAIRE_VERSION = "wellbeing-check-in-v1"

QUESTIONS = [
    {"id": "connection", "prompt": "How connected do you feel to the people around you?"},
    {"id": "support", "prompt": "How supported do you feel at work?"},
    {"id": "workload", "prompt": "How manageable does your workload feel?"},
]
QUESTION_KEYS = tuple(question["id"] for question in QUESTIONS)

SCALE = [{"value": value, "label": str(value)} for value in range(11)]
NOTICE = (
    "This fictional demonstration check-in has no clinical or diagnostic meaning. "
    "Use synthetic data only. Your individual answers and score are visible only to you; "
    "HR receives organization-level or team-level aggregates subject to a minimum cohort of five respondents."
)


def validate_answer_map(answer_map: dict[str, int], *, require_complete: bool = False) -> None:
    received = set(answer_map)
    expected = set(QUESTION_KEYS)
    extra = received - expected
    if extra:
        raise ValueError(f"Unknown question keys: {', '.join(sorted(extra))}")
    if require_complete and received != expected:
        missing = sorted(expected - received)
        raise ValueError(f"All three questions are required. Missing: {', '.join(missing)}")
    if any(type(value) is not int or value < 0 or value > 10 for value in answer_map.values()):
        raise ValueError("Every answer must be an integer from 0 to 10")


def score_answers(answer_map: dict[str, int]) -> float:
    validate_answer_map(answer_map, require_complete=True)
    return round((sum(answer_map.values()) / 3) * 10, 1)
