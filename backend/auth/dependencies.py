from typing import Optional, List

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from db.session import SessionLocal
from core.config import settings
from models.user_db import UserDB
from models.parent_student_db import ParentStudentDB
from models.teacher_assignment_db import TeacherAssignmentDB

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(token: str = Depends(oauth2_scheme), db=Depends(get_db)) -> UserDB:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    try:
        uid = int(user_id)
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(UserDB).filter(UserDB.id == uid).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


def require_role(roles: List[str]):
    def _guard(user: UserDB = Depends(get_current_user)) -> UserDB:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return _guard


def enforce_student_access(user: UserDB, student, db: Session) -> None:
    """Enforce role-based ownership access for a student record."""
    role = (getattr(user, "role", "") or "").lower()
    if role == "admin":
        return

    if role == "parent":
        ok = (
            db.query(ParentStudentDB)
            .filter(
                ParentStudentDB.parent_user_id == user.id,
                ParentStudentDB.student_id == student.id,
            )
            .first()
        )
        if not ok:
            raise HTTPException(status_code=403, detail="Forbidden")
        return

    if role == "teacher":
        ok = (
            db.query(TeacherAssignmentDB)
            .filter(
                TeacherAssignmentDB.teacher_user_id == user.id,
                TeacherAssignmentDB.grade == str(student.grade),
                TeacherAssignmentDB.section == str(student.section),
            )
            .first()
        )
        if not ok:
            raise HTTPException(status_code=403, detail="Forbidden")
        return

    raise HTTPException(status_code=403, detail="Forbidden")
