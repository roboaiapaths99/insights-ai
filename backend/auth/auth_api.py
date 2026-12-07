from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from db.session import SessionLocal
from models.user_db import UserDB
from models.parent_student_db import ParentStudentDB
from models.teacher_assignment_db import TeacherAssignmentDB
from models.student_db import StudentDB
from auth.auth_service import verify_password, create_access_token
from auth.dependencies import get_current_user

router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str


def _build_user_payload(user: UserDB, db) -> dict:
    payload = {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
    }

    role_low = (user.role or "").lower()
    if role_low == "parent":
        q = (
            db.query(StudentDB)
            .join(ParentStudentDB, ParentStudentDB.student_id == StudentDB.id)
            .filter(ParentStudentDB.parent_user_id == user.id)
            .order_by(StudentDB.grade.asc(), StudentDB.section.asc(), StudentDB.name.asc())
        )
        payload["students"] = [
            {
                "id": s.id,
                "name": s.name,
                "admission_no": s.admission_no,
                "grade": s.grade,
                "section": s.section,
            }
            for s in q.all()
        ]
    elif role_low == "teacher":
        rows = (
            db.query(TeacherAssignmentDB)
            .filter(TeacherAssignmentDB.teacher_user_id == user.id)
            .order_by(TeacherAssignmentDB.grade.asc(), TeacherAssignmentDB.section.asc())
            .all()
        )
        payload["assignments"] = [{"grade": r.grade, "section": r.section} for r in rows]

    return payload


@router.post("/login")
def login(payload: LoginRequest):
    db = SessionLocal()
    try:
        email = (payload.email or "").strip().lower()
        user = db.query(UserDB).filter(UserDB.email == email).first()
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid credentials")

        token = create_access_token({"sub": str(user.id), "role": user.role})

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": _build_user_payload(user, db),
        }
    finally:
        db.close()


@router.get("/me")
def me(user: UserDB = Depends(get_current_user)):
    db = SessionLocal()
    try:
        return _build_user_payload(user, db)
    finally:
        db.close()
