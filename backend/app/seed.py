from datetime import datetime, timezone
from uuid import NAMESPACE_URL, uuid5

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Answer, Assessment, Organization, Team, User
from app.services.questionnaire import QUESTIONNAIRE_VERSION, QUESTION_KEYS, score_answers

# Local demonstration only.
DEMO_PASSWORD = "DemoPass123!"
REPORTING_YEAR = 2026
REPORTING_MONTH = 12

# Every record is synthetic. submitted=None means the employee has not submitted
# during the reporting month. draft contains the answers saved so far, if any.
ORGANIZATIONS = [
    {
        "name": "Northstar Labs",
        "slug": "northstar-labs",
        "hr": ("Avery Thompson", "hr.admin@northstar.demo"),
        "teams": [
            {"name": "New Ventures", "slug": "new-ventures", "employees": []},
            {
                "name": "Engineering",
                "slug": "engineering",
                "employees": [
                    ("Alex Morgan", "alex.morgan@northstar.demo", [8, 7, 6], 12, [10, 9], [6, 6, 6], 3),
                    ("Jamie Chen", "jamie.chen@northstar.demo", [7, 8, 6], 11, None, None, None),
                    ("Taylor Reed", "taylor.reed@northstar.demo", [4, 5, 3], 10, None, None, None),
                    ("Sam Rivera", "sam.rivera@northstar.demo", [9, 8, 8], 9, None, None, None),
                    ("Jordan Blake", "jordan.blake@northstar.demo", [6, 7, 5], 8, None, None, None),
                    ("Casey Patel", "casey.patel@northstar.demo", None, None, [5], None, None),
                ],
            },
            {
                "name": "Product",
                "slug": "product",
                "employees": [
                    ("Riley Kim", "riley.kim@northstar.demo", [8, 7, 7], 12, None, None, None),
                    ("Morgan Ellis", "morgan.ellis@northstar.demo", [5, 5, 4], 10, None, None, None),
                    ("Quinn Parker", "quinn.parker@northstar.demo", None, None, [4, 3], None, None),
                    ("Drew Carter", "drew.carter@northstar.demo", None, None, None, None, None),
                ],
            },
            {
                "name": "People",
                "slug": "people",
                "employees": [
                    ("Skylar Brooks", "skylar.brooks@northstar.demo", None, None, None, None, None),
                    ("Devon Lee", "devon.lee@northstar.demo", None, None, None, None, None),
                ],
            },
        ],
    },
    {
        "name": "Cedar Collective",
        "slug": "cedar-collective",
        "hr": ("Robin Campbell", "hr.admin@cedar.demo"),
        "teams": [
            {
                "name": "Operations",
                "slug": "operations",
                "employees": [
                    ("Emerson Gray", "emerson.gray@cedar.demo", [8, 8, 7], 12, None, [6, 6, 6], 2),
                    ("Finley Brooks", "finley.brooks@cedar.demo", [7, 6, 7], 11, None, None, None),
                    ("Harper Lane", "harper.lane@cedar.demo", [6, 7, 6], 10, None, None, None),
                    ("Kai Bennett", "kai.bennett@cedar.demo", [9, 9, 8], 9, None, None, None),
                    ("Logan Reese", "logan.reese@cedar.demo", [5, 6, 5], 8, None, None, None),
                ],
            },
            {
                "name": "Research",
                "slug": "research",
                "employees": [
                    ("Micah Ellis", "micah.ellis@cedar.demo", [7, 7, 6], 12, None, None, None),
                    ("Noah Quinn", "noah.quinn@cedar.demo", None, None, [6, 5], None, None),
                    ("Oakley James", "oakley.james@cedar.demo", None, None, None, None, None),
                ],
            },
            {
                "name": "People",
                "slug": "people",
                "employees": [
                    ("Parker Rowan", "parker.rowan@cedar.demo", None, None, None, None, None),
                    ("Remy Sawyer", "remy.sawyer@cedar.demo", None, None, None, None, None),
                ],
            },
        ],
    },
]


def seed_id(key: str) -> str:
    return str(uuid5(NAMESPACE_URL, f"https://example.org/entrelacs/{key}"))


def timestamp(day: int, hour: int = 12) -> datetime:
    return datetime(REPORTING_YEAR, REPORTING_MONTH, day, hour, 0, 0, tzinfo=timezone.utc)


def add_assessment(
    db: Session,
    organization: Organization,
    employee: User,
    answers: list[int],
    *,
    status: str,
    day: int,
):
    answer_map = dict(zip(QUESTION_KEYS, answers))
    completed_at = timestamp(day) if status == "completed" else None
    assessment = Assessment(
        id=seed_id(f"{employee.email}/{day}/{status}"),
        organization_id=organization.id,
        employee_id=employee.id,
        questionnaire_version=QUESTIONNAIRE_VERSION,
        status=status,
        overall_score=score_answers(answer_map) if status == "completed" else None,
        created_at=timestamp(day, 9),
        updated_at=completed_at or timestamp(day, 10),
        completed_at=completed_at,
    )
    assessment.answers = [
        Answer(id=seed_id(f"{assessment.id}/{key}"), question_key=key, score=value)
        for key, value in answer_map.items()
    ]
    db.add(assessment)


def seed(db: Session) -> None:
    for organization_data in ORGANIZATIONS:
        organization = db.query(Organization).filter(Organization.slug == organization_data["slug"]).first()
        if organization is not None:
            continue

        organization = Organization(
            id=seed_id(organization_data["slug"]),
            created_at=timestamp(1, 0),
            name=organization_data["name"],
            slug=organization_data["slug"],
        )
        db.add(organization)
        db.flush()

        hr_name, hr_email = organization_data["hr"]
        db.add(
            User(
                organization_id=organization.id,
                team_id=None,
                id=seed_id(hr_email),
                created_at=timestamp(1, 0),
                email=hr_email,
                full_name=hr_name,
                password_hash=hash_password(DEMO_PASSWORD),
                role="hr_admin",
            )
        )

        for team_data in organization_data["teams"]:
            team = Team(
                organization_id=organization.id,
                id=seed_id(organization.slug + "/" + team_data["slug"]),
                name=team_data["name"],
                slug=team_data["slug"],
            )
            db.add(team)
            db.flush()

            for name, email, submitted, submitted_day, draft, previous, previous_day in team_data[
                "employees"
            ]:
                employee = User(
                    organization_id=organization.id,
                    team_id=team.id,
                    id=seed_id(email),
                    created_at=timestamp(1, 0),
                    email=email,
                    full_name=name,
                    password_hash=hash_password(DEMO_PASSWORD),
                    role="employee",
                )
                db.add(employee)
                db.flush()

                if previous is not None and previous_day is not None:
                    add_assessment(db, organization, employee, previous, status="completed", day=previous_day)
                if submitted is not None and submitted_day is not None:
                    add_assessment(
                        db, organization, employee, submitted, status="completed", day=submitted_day
                    )
                if draft is not None:
                    add_assessment(db, organization, employee, draft, status="draft", day=14)

    db.commit()
    print("Synthetic demo data is ready for the fixed reporting month 2026-12.")


if __name__ == "__main__":
    with SessionLocal() as session:
        seed(session)
