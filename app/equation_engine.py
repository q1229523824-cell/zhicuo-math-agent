from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from fractions import Fraction
from typing import Any

import sympy as sp


X = sp.Symbol("x")


MISCONCEPTIONS = {
    "sign_when_transposing": ("移项符号错误", "移项不是把数字搬过去，而是等式两边执行相同的加减运算。"),
    "missing_divide": ("没有除以未知数的系数", "你已经完成了移项，但还需要对等式两边同时除以未知数前的系数。"),
    "distribution": ("去括号错误", "括号外的系数要乘括号内的每一项，并特别注意负号。"),
    "fraction": ("分数运算错误", "先找公分母或用等式两边同乘分母，再进行后续运算。"),
    "arithmetic": ("基础运算错误", "你的解题方向接近正确，建议逐行验算正负号和四则运算。"),
    "concept": ("等式性质理解不牢", "解方程的核心是保持等号两边始终相等。"),
}


@dataclass
class EquationSolution:
    value: sp.Expr
    display: str


def normalize(text: str) -> str:
    value = unicodedata.normalize("NFKC", text).strip().lower()
    replacements = {
        "−": "-",
        "×": "*",
        "÷": "/",
        "·": "*",
        "：": ":",
        "＝": "=",
    }
    for source, target in replacements.items():
        value = value.replace(source, target)
    return value


def extract_equation(question: str) -> str:
    text = normalize(question)
    if ":" in text:
        text = text.rsplit(":", 1)[-1]
    text = re.sub(r"^(解|求解|方程)+", "", text).strip(" 。")
    if text.count("=") != 1:
        raise ValueError("当前版本需要一道只含一个等号的一元一次方程。")
    if re.search(r"[^0-9x+\-*/().=^\s]", text):
        raise ValueError("当前版本只支持未知数 x 和常见四则运算符。")
    return text.replace("^", "**")


def _parse_expr(text: str) -> sp.Expr:
    # Input is restricted by extract_equation / answer parsing before sympify.
    explicit = re.sub(r"(?<=\d)(?=x|\()", "*", text)
    explicit = re.sub(r"(?<=x)(?=\d|\()", "*", explicit)
    explicit = re.sub(r"(?<=\))(?=\d|x|\()", "*", explicit)
    return sp.sympify(explicit, locals={"x": X})


def solve_equation(question: str) -> EquationSolution:
    equation = extract_equation(question)
    left_text, right_text = equation.split("=", 1)
    left, right = _parse_expr(left_text), _parse_expr(right_text)
    expression = sp.expand(left - right)
    if sp.Poly(expression, X).degree() > 1:
        raise ValueError("当前版本仅支持一元一次方程。")
    solutions = sp.solve(sp.Eq(left, right), X)
    if len(solutions) != 1:
        raise ValueError("当前版本暂不处理无解或有无数个解的方程。")
    value = sp.simplify(solutions[0])
    return EquationSolution(value=value, display=f"x = {sp.sstr(value)}")


def parse_student_value(answer: str) -> sp.Expr:
    text = normalize(answer).strip(" 。")
    if "=" in text:
        left, right = [part.strip() for part in text.split("=", 1)]
        text = right if left == "x" else left if right == "x" else right
    if re.search(r"[^0-9+\-*/().^\s]", text):
        raise ValueError("答案请填写为 x = 数值，例如 x = 4 或 x = -3/2。")
    try:
        value = sp.simplify(_parse_expr(text.replace("^", "**")))
    except Exception as exc:
        raise ValueError("没有识别出有效答案，请按 x = 数值填写。") from exc
    if value.free_symbols:
        raise ValueError("答案中仍然包含未知数。")
    return value


def classify_misconception(question: str, submitted: sp.Expr, correct: sp.Expr, work: str) -> str:
    normalized_question = normalize(question)
    normalized_work = normalize(work)
    equation = extract_equation(question)
    left_text, right_text = equation.split("=", 1)
    expression = sp.expand(_parse_expr(left_text) - _parse_expr(right_text))
    coefficient = sp.simplify(expression.coeff(X))
    constant = sp.simplify(expression.subs(X, 0))
    # A common student path is: 2x + 3 = 10 -> 2x = 7 -> x = 7.
    # The submitted answer equals the isolated right-hand side, but the
    # student has not divided both sides by the coefficient of x.
    if coefficient not in (1, -1) and sp.simplify(submitted + constant) == 0:
        return "missing_divide"
    if sp.simplify(submitted + correct) == 0 and correct != 0:
        return "sign_when_transposing"
    if "(" in normalized_question and ")" in normalized_question:
        return "distribution"
    if "/" in normalized_question or "/" in normalized_work:
        return "fraction"
    try:
        if abs(float(submitted - correct)) <= 3:
            return "arithmetic"
    except (TypeError, ValueError):
        pass
    return "concept"


def _answer_for(a: int, b: int, c: int) -> str:
    value = Fraction(c - b, a)
    rendered = str(value.numerator) if value.denominator == 1 else f"{value.numerator}/{value.denominator}"
    return f"x = {rendered}"


def build_practice(misconception: str | None) -> list[dict[str, str]]:
    if misconception == "distribution":
        items = [
            ("引导题", "2(x + 3) = 14", "x = 4"),
            ("同类题", "3(x - 2) = 15", "x = 7"),
            ("复测题", "-2(x - 4) = 10", "x = -1"),
        ]
    elif misconception == "fraction":
        items = [
            ("引导题", "x/2 + 1 = 5", "x = 8"),
            ("同类题", "x/3 - 2 = 4", "x = 18"),
            ("复测题", "(x + 1)/4 = 3", "x = 11"),
        ]
    elif misconception == "sign_when_transposing":
        items = [
            ("引导题", "x + 4 = 10", "x = 6"),
            ("同类题", "2*x - 5 = 9", "x = 7"),
            ("复测题", "3*x + 7 = -2", "x = -3"),
        ]
    elif misconception == "missing_divide":
        items = [
            ("引导题", "2x + 4 = 12", "x = 4"),
            ("同类题", "3x - 6 = 9", "x = 5"),
            ("复测题", "4x + 8 = 20", "x = 3"),
        ]
    else:
        raw = [(1, 4, 10), (2, -5, 9), (3, 7, -2)]
        labels = ["引导题", "同类题", "复测题"]
        items = [
            (
                label,
                f"{'x' if a == 1 else f'{a}x'} {'+' if b >= 0 else '-'} {abs(b)} = {c}",
                _answer_for(a, b, c),
            )
            for label, (a, b, c) in zip(labels, raw, strict=True)
        ]
    return [{"stage": stage, "question": question, "answer": answer} for stage, question, answer in items]


def diagnose(question: str, student_answer: str, student_work: str = "") -> dict[str, Any]:
    solution = solve_equation(question)
    submitted = parse_student_value(student_answer)
    is_correct = bool(sp.simplify(submitted - solution.value) == 0)
    misconception_code = None if is_correct else classify_misconception(
        question, submitted, solution.value, student_work
    )
    if is_correct:
        misconception_label = None
        feedback = "答案正确。你已经能够独立解出这道方程，可以进入变式练习。"
    else:
        misconception_label, guidance = MISCONCEPTIONS[misconception_code]
        if misconception_code == "missing_divide":
            equation = extract_equation(question)
            left_text, right_text = equation.split("=", 1)
            expression = sp.expand(_parse_expr(left_text) - _parse_expr(right_text))
            coefficient = sp.simplify(expression.coeff(X))
            constant = sp.simplify(expression.subs(X, 0))
            isolated = sp.simplify(-constant)
            feedback = (
                f"你已经把常数项移到等号另一边，得到 {sp.sstr(coefficient)}x = {sp.sstr(isolated)}，"
                f"但还没有对等式两边同时除以 {sp.sstr(coefficient)}，所以把 x 直接写成了 {student_answer.strip()}。"
                f"正确步骤是：{sp.sstr(coefficient)}x ÷ {sp.sstr(coefficient)} = "
                f"{sp.sstr(isolated)} ÷ {sp.sstr(coefficient)}，所以 {solution.display}。"
            )
        else:
            feedback = (
                f"你的答案是 {student_answer.strip()}，正确答案是 {solution.display}。"
                f"初步判断：{misconception_label}。{guidance}"
            )
    return {
        "question": question.strip(),
        "student_answer": student_answer.strip(),
        "correct_answer": solution.display,
        "is_correct": is_correct,
        "knowledge_point": "一元一次方程",
        "misconception_code": misconception_code,
        "misconception_label": misconception_label,
        "feedback": feedback,
        "practice": build_practice(misconception_code),
    }
