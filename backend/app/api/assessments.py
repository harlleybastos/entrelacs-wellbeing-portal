from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_role
from app.db.session import get_db
from app.models import Answer, Assessment, AuditEvent, User
from app.schemas import AssessmentRead, DraftRead, DraftUpsert, QuestionnaireRead
from app.services.questionnaire import NOTICE, QUESTIONS, QUESTIONNAIRE_VERSION, SCALE, score_answers

router = APIRouter(prefix="/assessments", tags=["assessments"])


def owned(db: Session, user: User):
    return db.query(Assessment).filter(
        Assessment.employee_id == user.id,
        Assessment.organization_id == user.organization_id,
    )


@router.get("/questions", response_model=QuestionnaireRead)
def get_questions(_user: User = Depends(require_role("employee"))):
    return {
        "version": QUESTIONNAIRE_VERSION,
        "scale": SCALE,
        "questions": QUESTIONS,
        "notice": NOTICE,
    }


@router.get("/draft", response_model=DraftRead | None)
def get_my_draft(
    current_user: User = Depends(require_role("employee")),
    db: Session = Depends(get_db),
):
    return owned(db, current_user).filter_by(status="draft").one_or_none()


@router.put("/draft", response_model=DraftRead)
def save_my_draft(
    payload: DraftUpsert,
    current_user: User = Depends(require_role("employee")),
    db: Session = Depends(get_db),
):
    # Lock the employee even on first save, when there is no draft row to lock.
    db.query(User).filter_by(id=current_user.id).with_for_update().one()
    draft = owned(db, current_user).filter_by(status="draft").with_for_update().one_or_none()
    if payload.draft_id != (draft.id if draft else None):
        raise HTTPException(409, "This check-in has changed. Return to your overview to resume.")
    if draft is None:
        draft = Assessment(
            organization_id=current_user.organization_id,
            employee_id=current_user.id,
            questionnaire_version=QUESTIONNAIRE_VERSION,
        )
        db.add(draft)
    else:
        # Flush deletions before reusing the unique (assessment, question) keys.
        draft.answers.clear()
        db.flush()

    draft.answers = [Answer(**answer.model_dump()) for answer in payload.answers]
    draft.updated_at = datetime.now(timezone.utc)
    db.flush()
    # Return the database's timestamp representation for the submission check.
    db.refresh(draft, ["updated_at"])
    db.commit()
    return draft


@router.post("/{assessment_id}/submit", response_model=AssessmentRead)
def submit_draft(
    assessment_id: str,
    current_user: User = Depends(require_role("employee")),
    db: Session = Depends(get_db),
    saved_at: datetime | None = Header(default=None, alias="X-Draft-Updated-At"),
):
    assessment = owned(db, current_user).filter_by(id=assessment_id).with_for_update().one_or_none()
    if assessment is None:
        raise HTTPException(status_code=404, detail="Check-in not found")
    if assessment.status != "draft":
        raise HTTPException(status_code=409, detail="Submitted check-ins cannot be edited or submitted again")

    if saved_at is not None and saved_at != assessment.updated_at:
        raise HTTPException(409, "This draft changed in another tab. Review it before submitting.")

    answer_map = {answer.question_key: answer.score for answer in assessment.answers}
    try:
        assessment.overall_score = score_answers(answer_map)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    now = datetime.now(timezone.utc)
    assessment.status = "completed"
    assessment.completed_at = now
    assessment.updated_at = now
    db.add(
        AuditEvent(
            organization_id=current_user.organization_id,
            actor_id=current_user.id,
            action="check_in.submitted",
            resource_type="assessment",
            resource_id=assessment.id,
            event_metadata={"questionnaire_version": QUESTIONNAIRE_VERSION},
        )
    )
    db.commit()
    return assessment


@router.get("/me", response_model=list[AssessmentRead])
def list_my_assessments(
    current_user: User = Depends(require_role("employee")),
    db: Session = Depends(get_db),
):
    return (
        owned(db, current_user)
        .filter_by(status="completed")
        .options(joinedload(Assessment.answers))
        .order_by(Assessment.completed_at.desc(), Assessment.id.desc())
        .all()
    )


@router.get("/{assessment_id}", response_model=AssessmentRead)
def get_my_assessment(
    assessment_id: str,
    current_user: User = Depends(require_role("employee")),
    db: Session = Depends(get_db),
):
    assessment = owned(db, current_user).filter_by(id=assessment_id, status="completed").one_or_none()
    if assessment is None:
        raise HTTPException(404, "Check-in not found")
    return assessment
