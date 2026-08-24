import pytest

from app.equation_engine import diagnose, solve_equation


def test_solves_basic_linear_equation():
    solution = solve_equation("解方程：2*x + 3 = 11")
    assert solution.display == "x = 4"


def test_supports_implicit_multiplication():
    assert solve_equation("2x + 3 = 11").display == "x = 4"
    assert solve_equation("2(x + 3) = 14").display == "x = 4"


def test_correct_answer_is_recognized():
    result = diagnose("2*x + 3 = 11", "x = 4")
    assert result["is_correct"] is True
    assert result["misconception_code"] is None
    assert len(result["practice"]) == 3


def test_opposite_sign_is_classified():
    result = diagnose("2*x - 6 = 0", "x = -3")
    assert result["is_correct"] is False
    assert result["misconception_code"] == "sign_when_transposing"


def test_missing_division_is_explained_precisely():
    result = diagnose("2x + 3 = 10", "x = 7")
    assert result["misconception_code"] == "missing_divide"
    assert result["misconception_label"] == "没有除以未知数的系数"
    assert "对等式两边同时除以 2" in result["feedback"]
    assert "得到 2x = 7" in result["feedback"]


def test_parentheses_trigger_distribution_diagnosis():
    result = diagnose("2*(x + 3) = 14", "x = 5")
    assert result["misconception_code"] == "distribution"


def test_rejects_quadratic_equation():
    with pytest.raises(ValueError, match="一元一次"):
        solve_equation("x^2 = 4")


def test_rejects_unsafe_expression():
    with pytest.raises(ValueError):
        solve_equation("__import__('os') = x")
