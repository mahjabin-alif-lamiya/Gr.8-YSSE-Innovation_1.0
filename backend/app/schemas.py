from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator

from .preprocess import MAX_CHARS

Verdict = Literal["low_risk", "suspicious", "high_risk", "needs_review"]
Strength = Literal["strong", "medium", "weak"]


def _no_control(v: str) -> str:
    return "".join(c for c in v if c >= " " or c in "\n\t")  # PostgreSQL cannot store NUL


Text = Annotated[str, AfterValidator(_no_control)]


class AnalyzeRequest(BaseModel):
    text: str = Field(max_length=MAX_CHARS)
    save: bool = True  # Attack Lab sends false, so experiments never reach the queue or the statistics

    @field_validator("text")
    @classmethod
    def has_words(cls, v: str) -> str:
        if not any(c.isalnum() for c in v):
            raise ValueError("Enter a message or a link that contains words.")
        return v


class Detector(BaseModel):
    name: str
    risk: float | None
    status: Literal["ok", "unavailable", "error", "not_applicable"]


class Reason(BaseModel):
    code: str
    strength: Strength
    source: str
    direction: Literal["raises", "lowers", "neutral"]
    detail: str


class Highlight(BaseModel):
    start: int
    end: int
    strength: Strength


class LinkResult(BaseModel):
    display: str
    host: str
    domain: str
    risk: float | None


class AnalyzeResponse(BaseModel):
    id: str | None
    saved: bool
    score: int
    verdict: Verdict
    scam_type: str
    model_version: str
    conflict: bool
    masked_text: str
    highlights: list[Highlight]
    detectors: list[Detector]
    reasons: list[Reason]
    links: list[LinkResult]
    advice_code: str
    advice_codes: list[str]


class ReportRequest(BaseModel):
    analysis_id: Text = Field(max_length=32)
    reason: Literal["scam", "false_alarm", "missed_scam", "other"]
    comment: Text = Field(default="", max_length=1000)


class LoginRequest(BaseModel):
    email: Text = Field(max_length=255)
    password: str = Field(max_length=200)


class AccountRequest(BaseModel):
    email: Text = Field(max_length=255)
    password: str = Field(max_length=128)


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    email: str
    created_at: datetime


MAX_REPLY = 2000


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: Text = Field(max_length=MAX_REPLY)  # an answer must fit back in as history


class ChatRequest(BaseModel):
    message: Text = Field(max_length=1000)
    language: Literal["bn", "en"]
    consent: bool = False
    analysis_id: str | None = Field(default=None, pattern=r"^[0-9a-f]{32}$")
    history: list[ChatTurn] = Field(default=[], max_length=6)

    @field_validator("message")
    @classmethod
    def has_words(cls, v: str) -> str:
        if not any(c.isalnum() for c in v):
            raise ValueError("Write a question.")
        return v


class ChatOut(BaseModel):
    reply: str
    refused: bool


class SaveRequest(BaseModel):
    analysis_id: str = Field(pattern=r"^[0-9a-f]{32}$")


class HistoryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    input_type: str
    masked_text: str
    score: int
    verdict: Verdict
    scam_type: str


class HistoryPage(BaseModel):
    total: int
    items: list[HistoryItem]


class HistoryRecord(HistoryItem):
    model_version: str
    conflict: bool
    highlights: list[Highlight]
    detectors: list[Detector]
    reasons: list[Reason]
    links: list[LinkResult]
    advice_code: str
    advice_codes: list[str]


class AlertUpdate(BaseModel):
    decision: Literal["confirmed_scam", "false_alarm", "unclear"]
    note: Text = Field(default="", max_length=2000)


class CampaignUpdate(AlertUpdate):
    alert_ids: list[Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]] = Field(min_length=1, max_length=300)


class ReportOut(BaseModel):
    reason: str
    comment: str
    created_at: datetime


class AlertOut(BaseModel):
    id: str
    status: Literal["open", "resolved"]
    decision: str | None
    note: str
    created_at: datetime
    resolved_at: datetime | None
    report_count: int
    reports: list[ReportOut]  # the newest 20
    analysis: dict
