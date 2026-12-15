from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models import Assessment, AuditEvent, Team, User
from app.schemas import HRDashboardResponse

router = APIRouter(prefix="/dashboard", tags=["dashboards"])


MONTH_START = datetime(2026, 12, 1, tzinfo=timezone.utc)
MONTH_END = datetime(2027, 1, 1, tzinfo=timezone.utc)
MIN_RESPONDENTS = 5


@router.get("/hr", response_model=HRDashboardResponse)
def hr_dashboard(
    team_id: str | None = Query(default=None),
    current_user: User = Depends(require_role("hr_admin")),
    db: Session = Depends(get_db),
):
    organization = current_user.organization
    teams = (
        db.query(Team)
        .filter(Team.organization_id == current_user.organization_id)
        .order_by(Team.name.asc())
        .all()
    )
    selected_team = None
    if team_id is not None:
        selected_team = next((team for team in teams if team.id == team_id), None)
        if selected_team is None:
            raise HTTPException(status_code=404, detail="Team not found")

    eligible_query = db.query(func.count(User.id)).filter(
        User.organization_id == current_user.organization_id,
        User.role == "employee",
        User.is_active.is_(True),
    )
    if team_id is not None:
        eligible_query = eligible_query.filter(User.team_id == team_id)
    eligible_employees = eligible_query.scalar() or 0

    assessments_query = (
        db.query(Assessment)
        .join(User, User.id == Assessment.employee_id)
        .filter(
            Assessment.organization_id == current_user.organization_id,
            Assessment.status == "completed",
            Assessment.completed_at >= MONTH_START,
            Assessment.completed_at < MONTH_END,
            User.organization_id == current_user.organization_id,
            User.role == "employee",
            User.is_active.is_(True),
        )
    )
    if team_id is not None:
        assessments_query = assessments_query.filter(User.team_id == team_id)

    assessments = assessments_query.order_by(Assessment.completed_at.desc(), Assessment.id.desc()).all()
    latest_by_employee: dict[str, Assessment] = {}
    for assessment in assessments:
        latest_by_employee.setdefault(assessment.employee_id, assessment)
    latest = list(latest_by_employee.values())
    respondents = len(latest)
    participation_rate = round((respondents / eligible_employees) * 100, 1) if eligible_employees else None
    suppressed = respondents < MIN_RESPONDENTS

    if eligible_employees == 0:
        message = "No eligible employees"
    elif suppressed:
        message = "Insufficient responses"
    else:
        message = None

    average_score = None if suppressed else round(sum(item.overall_score for item in latest) / respondents, 1)

    db.add(
        AuditEvent(
            organization_id=current_user.organization_id,
            actor_id=current_user.id,
            action="dashboard.hr.viewed",
            resource_type="organization_aggregate" if team_id is None else "team_aggregate",
            resource_id=team_id or current_user.organization_id,
            event_metadata={"reporting_month": MONTH_START.strftime("%Y-%m"), "respondents": respondents},
        )
    )
    db.commit()

    return HRDashboardResponse(
        organization_name=organization.name,
        reporting_month=MONTH_START.strftime("%Y-%m"),
        selected_team_id=selected_team.id if selected_team else None,
        selected_team_name=selected_team.name if selected_team else None,
        teams=[{"id": team.id, "name": team.name} for team in teams],
        minimum_cohort_size=MIN_RESPONDENTS,
        eligible_employees=eligible_employees,
        respondents=respondents,
        participation_rate=participation_rate,
        average_score=average_score,
        suppressed=suppressed,
        message=message,
    )
