from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    full_name: str
    role: Literal["employee", "hr_admin"]
    organization_name: str


class LoginRequest(BaseModel, extra="forbid"):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class QuestionRead(BaseModel):
    id: str
    prompt: str


class ScaleOption(BaseModel):
    value: int
    label: str


class QuestionnaireRead(BaseModel):
    version: str
    scale: list[ScaleOption]
    questions: list[QuestionRead]
    notice: str


class AnswerInput(BaseModel, extra="forbid"):
    question_key: Literal["connection", "support", "workload"]
    score: int = Field(ge=0, le=10, strict=True)


class DraftUpsert(BaseModel, extra="forbid"):
    draft_id: str | None = Field(default=None, max_length=36)
    answers: list[AnswerInput] = Field(max_length=3)

    @model_validator(mode="after")
    def validate_unique_questions(self):
        keys = [answer.question_key for answer in self.answers]
        if len(keys) != len(set(keys)):
            raise ValueError("Each question can be answered only once")
        return self


class AnswerRead(BaseModel, from_attributes=True):
    question_key: str
    score: int


class DraftRead(BaseModel, from_attributes=True):
    id: str
    status: Literal["draft"]
    created_at: datetime
    updated_at: datetime
    answers: list[AnswerRead]


class AssessmentRead(BaseModel, from_attributes=True):
    id: str
    created_at: datetime
    completed_at: datetime
    overall_score: float
    answers: list[AnswerRead]


class TeamOption(BaseModel):
    id: str
    name: str


class HRDashboardResponse(BaseModel):
    organization_name: str
    reporting_month: str
    selected_team_id: str | None = None
    selected_team_name: str | None = None
    teams: list[TeamOption] = Field(default_factory=list)
    minimum_cohort_size: int
    eligible_employees: int
    respondents: int
    participation_rate: float | None = None
    average_score: float | None = None
    suppressed: bool
    message: str | None = None
