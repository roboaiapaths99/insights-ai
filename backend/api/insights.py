from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, HTTPException, Depends, Query
from sqlalchemy.orm import Session

from services.analytics_service import (
    compute_dashboard,
    compute_parent_class_insights,
    get_student,
)
from services.llm_service import generate_academic_summary

from auth.dependencies import require_role, get_db, enforce_student_access

router = APIRouter()


@router.post("/{student_id}/ai-insights", summary="Generate academic summary")
def get_ai_insights(
    student_id: int,
    exam_name: str | None = Query(None),
    payload: Optional[Dict[str, Any]] = Body(default=None),
    user=Depends(require_role(["Parent", "Teacher", "Admin"])),
    db: Session = Depends(get_db),
):
    student = get_student(student_id, db=db)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    enforce_student_access(user, student, db)

    if isinstance(payload, dict) and payload.get("metrics"):
        dashboard_data = payload
    else:
        base = compute_dashboard(student_id)

        selected_exam = (exam_name or "").strip()
        if not selected_exam:
            trend = base.get("overall_trend") or []
            selected_exam = trend[-1]["exam_name"] if trend else "Final"

        class_insights = compute_parent_class_insights(
            student_id=student_id,
            exam_name=selected_exam,
        )

        teacher_feedback = base.get("teacher_feedback") or class_insights.get("teacher_feedback")

        dashboard_data = {
            **base,
            **class_insights,
            "teacher_feedback": teacher_feedback,
        }

    summary = generate_academic_summary(dashboard_data)
    return {"summary": summary}
