import pytest

from app.services.questionnaire import QUESTIONS, score_answers, validate_answer_map


def test_questionnaire_contains_the_three_required_questions():
    assert [question["id"] for question in QUESTIONS] == ["connection", "support", "workload"]


def test_score_is_the_arithmetic_mean_multiplied_by_ten():
    assert score_answers({"connection": 8, "support": 6, "workload": 10}) == 80.0
    assert score_answers({"connection": 5, "support": 5, "workload": 5}) == 50.0
    assert score_answers({"connection": 0, "support": 5, "workload": 10}) == 50.0
    assert score_answers({"connection": 10, "support": 10, "workload": 10}) == 100.0
    assert score_answers({"connection": 0, "support": 0, "workload": 0}) == 0.0
    assert score_answers({"connection": 1, "support": 2, "workload": 2}) == 16.7


def test_scoring_rejects_missing_questions():
    with pytest.raises(ValueError, match="All three questions are required"):
        score_answers({"connection": 5, "support": 6})


@pytest.mark.parametrize("value", [-1, 11, True, 1.5])
def test_answer_validation_rejects_out_of_range_or_non_integer_values(value):
    with pytest.raises(ValueError):
        validate_answer_map({"connection": value})


def test_answer_validation_rejects_unknown_question_keys():
    with pytest.raises(ValueError, match="Unknown question keys"):
        validate_answer_map({"unknown": 5})
