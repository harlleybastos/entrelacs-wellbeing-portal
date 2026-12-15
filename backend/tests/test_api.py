from datetime import datetime, timezone

import pytest

from app.models import Answer, Assessment, User
from app.services.questionnaire import QUESTIONNAIRE_VERSION, score_answers

PASSWORD = "Password123!"


def login(client, email):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def make_employee(db_session, organization, team, index, *, email_domain="example.com"):
    employee = User(
        organization_id=organization.id,
        team_id=team.id,
        email=f"person{index}@{email_domain}",
        full_name=f"Synthetic Person {index}",
        password_hash="not-used-in-this-test",
        role="employee",
    )
    db_session.add(employee)
    db_session.flush()
    return employee


def make_assessment(db_session, employee, values, *, day=10, status="completed", hour=12):
    answer_map = dict(zip(("connection", "support", "workload"), values))
    completed_at = datetime(2026, 12, day, hour, tzinfo=timezone.utc) if status == "completed" else None
    assessment = Assessment(
        organization_id=employee.organization_id,
        employee_id=employee.id,
        questionnaire_version=QUESTIONNAIRE_VERSION,
        status=status,
        overall_score=score_answers(answer_map) if status == "completed" else None,
        created_at=datetime(2026, 12, day, 9, tzinfo=timezone.utc),
        updated_at=datetime(2026, 12, day, 10, tzinfo=timezone.utc),
        completed_at=completed_at,
    )
    assessment.answers = [Answer(question_key=key, score=value) for key, value in answer_map.items()]
    db_session.add(assessment)
    db_session.flush()
    return assessment


def test_employee_can_save_resume_and_submit_a_draft(client, accounts):
    token = login(client, "employee@example.com")
    headers = auth(token)

    saved = client.put(
        "/api/v1/assessments/draft",
        headers=headers,
        json={"answers": [{"question_key": "connection", "score": 8}]},
    )
    assert saved.status_code == 200
    draft_id = saved.json()["id"]
    assert saved.json()["status"] == "draft"
    assert saved.json()["answers"] == [{"question_key": "connection", "score": 8}]

    headers = auth(login(client, "employee@example.com"))
    resumed = client.get("/api/v1/assessments/draft", headers=headers)
    assert resumed.status_code == 200
    assert resumed.json()["id"] == draft_id

    incomplete_submit = client.post(f"/api/v1/assessments/{draft_id}/submit", headers=headers)
    assert incomplete_submit.status_code == 422

    completed_draft = client.put(
        "/api/v1/assessments/draft",
        headers=headers,
        json={
            "draft_id": draft_id,
            "answers": [
                {"question_key": "connection", "score": 0},
                {"question_key": "support", "score": 5},
                {"question_key": "workload", "score": 10},
            ],
        },
    )
    assert completed_draft.json()["id"] == draft_id

    url = f"/api/v1/assessments/{draft_id}/submit"
    stale_headers = {**headers, "X-Draft-Updated-At": saved.json()["updated_at"]}
    assert client.post(url, headers=stale_headers).status_code == 409
    submitted = client.post(
        url, headers={**headers, "X-Draft-Updated-At": completed_draft.json()["updated_at"]}
    )
    assert submitted.status_code == 200
    assert submitted.json()["overall_score"] == 50.0
    assert len(submitted.json()["answers"]) == 3

    history = client.get("/api/v1/assessments/me", headers=headers)
    assert history.status_code == 200
    assert [item["id"] for item in history.json()] == [draft_id]


def test_submitted_checkin_cannot_be_submitted_again(client, accounts):
    token = login(client, "employee@example.com")
    headers = auth(token)
    saved = client.put(
        "/api/v1/assessments/draft",
        headers=headers,
        json={
            "answers": [
                {"question_key": "connection", "score": 7},
                {"question_key": "support", "score": 7},
                {"question_key": "workload", "score": 7},
            ]
        },
    )
    assessment_id = saved.json()["id"]
    assert client.post(f"/api/v1/assessments/{assessment_id}/submit", headers=headers).status_code == 200
    repeated = client.post(f"/api/v1/assessments/{assessment_id}/submit", headers=headers)
    assert repeated.status_code == 409
    stale = client.put(
        "/api/v1/assessments/draft", headers=headers, json={"draft_id": assessment_id, "answers": []}
    )
    assert stale.status_code == 409
    new = client.put("/api/v1/assessments/draft", headers=headers, json={"answers": []})
    assert new.json()["id"] != assessment_id
    original = client.get(f"/api/v1/assessments/{assessment_id}", headers=headers).json()
    assert original["overall_score"] == 70
    assert [a["score"] for a in original["answers"]] == [7, 7, 7]


def test_employee_cannot_read_another_employees_result_or_draft(client, accounts, db_session):
    other_draft = make_assessment(db_session, accounts["other_employee"], [6], status="draft")
    other_result = make_assessment(db_session, accounts["other_employee"], [6, 6, 6])
    db_session.commit()
    token = login(client, "employee@example.com")
    headers = auth(token)
    assert client.get(f"/api/v1/assessments/{other_result.id}", headers=headers).status_code == 404
    assert client.get("/api/v1/assessments/draft", headers=headers).json() is None
    assert client.get(f"/api/v1/assessments/{other_draft.id}", headers=headers).status_code == 404
    assert client.post(f"/api/v1/assessments/{other_draft.id}/submit", headers=headers).status_code == 404
    assert (
        client.get(f"/api/v1/assessments/me?employee_id={other_result.employee_id}", headers=headers).json()
        == []
    )
    assert (
        client.put(
            "/api/v1/assessments/draft", headers=headers, json={"draft_id": other_draft.id, "answers": []}
        ).status_code
        == 409
    )


def test_employee_cannot_access_hr_dashboard(client, accounts):
    token = login(client, "employee@example.com")
    assert client.get("/api/v1/dashboard/hr", headers=auth(token)).status_code == 403


def test_hr_dashboard_uses_latest_submitted_in_fixed_month_and_excludes_drafts(client, accounts, db_session):
    employees = [accounts["employee"], accounts["other_employee"]] + [
        make_employee(db_session, accounts["organization"], accounts["engineering"], i) for i in range(4)
    ]
    make_assessment(db_session, employees[0], [1, 1, 1], day=3)
    make_assessment(db_session, employees[0], [10, 10, 10], day=15)
    make_assessment(db_session, employees[1], [8, 8, 8], day=9)
    make_assessment(db_session, employees[2], [6, 6, 6], day=10)
    make_assessment(db_session, employees[3], [4, 4, 4], day=11)
    make_assessment(db_session, employees[4], [2, 2, 2], day=12)
    make_assessment(db_session, employees[5], [10, 10, 10], day=14, status="draft")
    make_assessment(db_session, employees[0], [0], day=16, status="draft")
    future = make_assessment(db_session, employees[0], [0, 0, 0])
    future.completed_at = datetime(2027, 1, 1, tzinfo=timezone.utc)
    # A completed check-in outside the fixed reporting month must not count.
    outside_month = make_assessment(db_session, employees[5], [10, 10, 10], day=30)
    outside_month.completed_at = datetime(2026, 11, 30, 12, tzinfo=timezone.utc)
    db_session.commit()

    token = login(client, "hr@example.com")
    response = client.get("/api/v1/dashboard/hr", headers=auth(token))
    assert response.status_code == 200
    payload = response.json()
    assert payload["reporting_month"] == "2026-12"
    assert payload["eligible_employees"] == 6
    assert payload["respondents"] == 5
    assert payload["participation_rate"] == 83.3
    assert payload["average_score"] == 60.0
    assert payload["suppressed"] is False

    team_payload = client.get(
        f"/api/v1/dashboard/hr?team_id={accounts['engineering'].id}",
        headers=auth(token),
    ).json()
    assert team_payload["selected_team_name"] == "Engineering"
    assert team_payload["eligible_employees"] == 6
    assert team_payload["respondents"] == 5
    assert team_payload["average_score"] == 60.0
    assert (
        set(payload)
        == set(team_payload)
        == {
            "organization_name",
            "reporting_month",
            "selected_team_id",
            "selected_team_name",
            "teams",
            "minimum_cohort_size",
            "eligible_employees",
            "respondents",
            "participation_rate",
            "average_score",
            "suppressed",
            "message",
        }
    )
    assert all(set(team) == {"name", "id"} for team in payload["teams"])
    serialized = str([payload, team_payload]).lower()
    assert all(person.id not in serialized for person in employees)
    assert "synthetic person" not in serialized
    assert "@example.com" not in serialized
    assert "employee_id" not in serialized
    assert "answers" not in payload


def test_hr_team_filter_suppresses_small_cohorts_but_keeps_counts(client, accounts, db_session):
    employees = [
        make_employee(db_session, accounts["organization"], accounts["product"], i + 20) for i in range(4)
    ]
    for employee in employees[:2]:
        make_assessment(db_session, employee, [8, 8, 8])
    db_session.commit()

    token = login(client, "hr@example.com")
    response = client.get(f"/api/v1/dashboard/hr?team_id={accounts['product'].id}", headers=auth(token))
    assert response.status_code == 200
    payload = response.json()
    assert payload["selected_team_name"] == "Product"
    assert payload["eligible_employees"] == 4
    assert payload["respondents"] == 2
    assert payload["participation_rate"] == 50.0
    assert payload["average_score"] is None
    assert payload["suppressed"] is True
    assert payload["message"] == "Insufficient responses"


def test_hr_team_filter_shows_no_eligible_employees(client, accounts):
    token = login(client, "hr@example.com")
    response = client.get(f"/api/v1/dashboard/hr?team_id={accounts['product'].id}", headers=auth(token))
    assert response.status_code == 200
    payload = response.json()
    assert payload["eligible_employees"] == 0
    assert payload["respondents"] == 0
    assert payload["participation_rate"] is None
    assert payload["average_score"] is None
    assert payload["message"] == "No eligible employees"


def test_hr_cannot_filter_to_another_organization_team(client, accounts):
    token = login(client, "hr@example.com")
    response = client.get(f"/api/v1/dashboard/hr?team_id={accounts['other_team'].id}", headers=auth(token))
    assert response.status_code == 404


def test_hr_dashboard_is_scoped_to_its_organization(client, accounts, db_session):
    for index in range(5):
        person = make_employee(
            db_session,
            accounts["other_organization"],
            accounts["other_team"],
            index + 100,
            email_domain="other.test",
        )
        make_assessment(db_session, person, [10, 10, 10])
    db_session.commit()
    token = login(client, "hr@example.com")
    query = {"organization_id": accounts["other_organization"].id, "role": "hr_admin"}
    payload = client.get("/api/v1/dashboard/hr", params=query, headers=auth(token)).json()
    assert accounts["other_team"].id not in str(payload)
    assert payload["organization_name"] == "Test Org"
    assert payload["eligible_employees"] == 2
    assert payload["respondents"] == 0
    assert payload["average_score"] is None


def test_hr_dashboard_counts_all_eligible_employees_in_denominator(client, accounts, db_session):
    for index in range(4):
        employee = make_employee(
            db_session,
            accounts["organization"],
            accounts["engineering"],
            index + 200,
            email_domain="denominator.test",
        )
        if index < 3:
            make_assessment(db_session, employee, [5, 5, 5])
    db_session.commit()
    token = login(client, "hr@example.com")
    payload = client.get("/api/v1/dashboard/hr", headers=auth(token)).json()
    assert payload["eligible_employees"] == 6
    assert payload["respondents"] == 3
    assert payload["participation_rate"] == 50.0
    assert payload["average_score"] is None


def test_questionnaire_endpoint_has_three_required_questions_and_zero_to_ten_scale(client, accounts):
    token = login(client, "employee@example.com")
    payload = client.get("/api/v1/assessments/questions", headers=auth(token)).json()
    assert [question["id"] for question in payload["questions"]] == ["connection", "support", "workload"]
    assert [option["value"] for option in payload["scale"]] == list(range(11))


@pytest.mark.parametrize("value", [-1, 11, "3", True, None, 2.5])
def test_invalid_answer_rejected_by_api(client, accounts, value):
    headers = auth(login(client, accounts["employee"].email))
    response = client.put(
        "/api/v1/assessments/draft",
        headers=headers,
        json={"answers": [{"question_key": "support", "score": value}]},
    )
    assert response.status_code == 422
    assert client.get("/api/v1/assessments/draft", headers=headers).json() is None


def test_rejects_untrusted_fields_and_duplicate_questions(client, accounts):
    headers = auth(login(client, accounts["employee"].email))
    answer = {"question_key": "workload", "score": 4}
    for body in [
        {"answers": [answer, answer]},
        {"answers": [dict(answer, question_key="other")]},
        {"answers": [answer], "overall_score": 99},
        {"answers": [answer], "employee_id": accounts["other_employee"].id},
        {"answers": [answer], "organization_id": accounts["other_organization"].id},
    ]:
        assert client.put("/api/v1/assessments/draft", headers=headers, json=body).status_code == 422


def test_hr_cannot_access_individual_routes(client, accounts, db_session):
    result = make_assessment(db_session, accounts["employee"], [8, 6, 10])
    draft = make_assessment(db_session, accounts["employee"], [8], status="draft")
    db_session.commit()
    for role in ("hr", "other_hr"):
        headers = auth(login(client, accounts[role].email))
        for path in ["me", "draft", "questions", result.id]:
            assert client.get(f"/api/v1/assessments/{path}", headers=headers).status_code == 403
        assert (
            client.put("/api/v1/assessments/draft", headers=headers, json={"answers": []}).status_code == 403
        )
        assert client.post(f"/api/v1/assessments/{draft.id}/submit", headers=headers).status_code == 403


def test_authentication_required(client, accounts, db_session):
    assert client.get("/api/v1/dashboard/hr").status_code == 401
    assert client.get("/api/v1/assessments/me", headers=auth("invalid")).status_code == 401
    invalid = client.post("/api/v1/auth/login", json={"email": "invalid", "password": "redact-me"})
    assert invalid.status_code == 422 and "redact-me" not in invalid.text
    body = {"email": accounts["hr"].email, "password": "wrong"}
    assert client.post("/api/v1/auth/login", json=body).status_code == 401
    headers = auth(login(client, accounts["hr"].email))
    accounts["hr"].is_active = False
    db_session.commit()
    assert client.get("/api/v1/dashboard/hr", headers=headers).status_code == 401


def test_four_distinct_respondents_with_repeats_still_suppressed(client, accounts, db_session):
    for index in range(4):
        employee = make_employee(db_session, accounts["organization"], accounts["product"], index)
        for day in (1, 15):
            make_assessment(db_session, employee, [10, 10, 10], day=day)
    db_session.commit()
    headers = auth(login(client, accounts["hr"].email))
    for params in [{}, {"team_id": accounts["product"].id}]:
        data = client.get("/api/v1/dashboard/hr", params=params, headers=headers).json()
        assert data["respondents"] == 4
        assert data["average_score"] is None
        assert data["suppressed"]


def test_seed_is_repeatable_and_partial_drafts_survive(client, db_session):
    from app.seed import DEMO_PASSWORD, seed

    seed(db_session)
    seed(db_session)
    assert db_session.query(User).count() == 24
    assert db_session.query(Assessment).filter_by(status="draft").count() == 4
    assert db_session.query(Assessment).filter_by(status="completed").count() == 15
    login_body = {"email": "alex.morgan@northstar.demo", "password": DEMO_PASSWORD}
    headers = auth(client.post("/api/v1/auth/login", json=login_body).json()["access_token"])
    assert len(client.get("/api/v1/assessments/draft", headers=headers).json()["answers"]) == 2
    assert len(client.get("/api/v1/assessments/me", headers=headers).json()) == 2
