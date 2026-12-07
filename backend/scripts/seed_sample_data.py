from __future__ import annotations

from datetime import date

import db.init_db  # noqa: F401 - ensures all SQLAlchemy models are registered
from db.session import SessionLocal
from models.user_db import UserDB
from models.student_db import StudentDB
from models.subject import Subject
from models.exam import Exam
from models.marks import Mark
from models.parent_student_db import ParentStudentDB
from models.teacher_assignment_db import TeacherAssignmentDB
from models.teacher_feedback import TeacherFeedback


FIRST_NAMES = [
    "Aarav", "Diya", "Rohan", "Ananya", "Kabir",
    "Meera", "Vivaan", "Saanvi", "Aditya", "Ishaan",
    "Kavya", "Arjun", "Navya", "Reyansh", "Myra",
    "Vihaan", "Aadhya", "Sai", "Pari", "Krishna",
    "Riya", "Dev", "Tara", "Yash", "Nisha",
]

LAST_NAMES = [
    "Sharma", "Patel", "Verma", "Iyer", "Nair",
    "Joshi", "Reddy", "Gupta", "Mehta", "Kulkarni",
]


def _score_for(student_idx: int, exam_idx: int, subj_idx: int) -> float:
    """Deterministic, realistic score (55..98) with steady improvement across exams."""
    base = 64 + ((student_idx * 7 + subj_idx * 5) % 24)
    trend = exam_idx * 3  # +0 Unit 1, +3 Mid Term, +6 Final
    val = min(98, max(52, base + trend))
    # Keep Aarav (#0) strong in CS (4) & Maths (0), weaker in Social Studies (3)
    if student_idx == 0:
        overrides = [84, 80, 78, 68, 90]
        val = min(98, overrides[subj_idx] + exam_idx * 4)
    return float(val)


def main() -> None:
    print("\n=== Seeding 50 Students & Academic Data ===\n")
    db = SessionLocal()
    try:
        # 1. Subjects
        subject_names = [
            "Mathematics",
            "Science",
            "English",
            "Social Studies",
            "Computer Science",
        ]
        subjects: list[Subject] = []
        for nm in subject_names:
            sub = db.query(Subject).filter(Subject.name == nm).first()
            if not sub:
                sub = Subject(name=nm)
                db.add(sub)
                db.flush()
            subjects.append(sub)

        # 2. 50 Students (25 in Grade 6A, 25 in Grade 6B)
        students: list[StudentDB] = []
        for i in range(50):
            section = "A" if i < 25 else "B"
            num = (i % 25) + 1
            adm = f"GVPS-6{section}-{num:03d}"
            name = f"{FIRST_NAMES[i % len(FIRST_NAMES)]} {LAST_NAMES[i % len(LAST_NAMES)]}"
            st = db.query(StudentDB).filter(StudentDB.admission_no == adm).first()
            if not st:
                st = StudentDB(name=name, admission_no=adm, grade="6", section=section)
                db.add(st)
                db.flush()
            students.append(st)

        # 3. 3 Exams
        exam_defs = [
            ("Unit 1", date(2025, 10, 15), 100),
            ("Mid Term", date(2025, 12, 10), 100),
            ("Final", date(2026, 3, 5), 100),
        ]
        exams: list[Exam] = []
        for exam_name, exam_date, max_score in exam_defs:
            ex = (
                db.query(Exam)
                .filter(Exam.exam_name == exam_name, Exam.exam_date == exam_date)
                .first()
            )
            if not ex:
                ex = Exam(exam_name=exam_name, exam_date=exam_date, max_score=max_score)
                db.add(ex)
                db.flush()
            exams.append(ex)

        # 4. Marks (50 students x 5 subjects x 3 exams = 750 marks)
        existing_marks = {
            (m.exam_id, m.student_id, m.subject_id): m
            for m in db.query(Mark).all()
        }
        for e_idx, ex in enumerate(exams):
            for s_idx, st in enumerate(students):
                for sub_idx, sub in enumerate(subjects):
                    score_val = _score_for(s_idx, e_idx, sub_idx)
                    key = (ex.id, st.id, sub.id)
                    if key not in existing_marks:
                        db.add(
                            Mark(
                                exam_id=ex.id,
                                student_id=st.id,
                                subject_id=sub.id,
                                marks_obtained=score_val,
                                max_marks=100.0,
                            )
                        )
                    else:
                        existing_marks[key].marks_obtained = score_val
                        existing_marks[key].max_marks = 100.0

        # 5. Assign already-present Teacher & Parent users
        teachers = db.query(UserDB).filter(UserDB.role == "Teacher").all()
        parents = db.query(UserDB).filter(UserDB.role == "Parent").all()

        for t in teachers:
            for sec in ("A", "B"):
                exists = (
                    db.query(TeacherAssignmentDB)
                    .filter(
                        TeacherAssignmentDB.teacher_user_id == t.id,
                        TeacherAssignmentDB.grade == "6",
                        TeacherAssignmentDB.section == sec,
                    )
                    .first()
                )
                if not exists:
                    db.add(TeacherAssignmentDB(teacher_user_id=t.id, grade="6", section=sec))

        # Link each existing parent to 2 students (e.g. Aarav Sharma & Diya Patel for first parent)
        for p_idx, p in enumerate(parents):
            for offset in (0, 1):
                st = students[(p_idx * 2 + offset) % len(students)]
                exists = (
                    db.query(ParentStudentDB)
                    .filter(
                        ParentStudentDB.parent_user_id == p.id,
                        ParentStudentDB.student_id == st.id,
                    )
                    .first()
                )
                if not exists:
                    db.add(ParentStudentDB(parent_user_id=p.id, student_id=st.id))

        # 6. Seed Teacher Feedback on Final exam for top students
        final_exam = exams[-1]
        teacher_id = teachers[0].id if teachers else None
        sample_notes = [
            ("Excellent", "Strong analytical skills in Computer Science & Maths; keep practicing Social Studies outlines."),
            ("Good", "Consistent effort across all subjects and active class participation."),
            ("Good", "Steady improvement in Science; continue regular weekly revision."),
        ]
        for idx, (remark, note) in enumerate(sample_notes):
            st = students[idx]
            fb = (
                db.query(TeacherFeedback)
                .filter(
                    TeacherFeedback.student_id == st.id,
                    TeacherFeedback.exam_id == final_exam.id,
                    TeacherFeedback.teacher_user_id == teacher_id,
                )
                .first()
            )
            if not fb:
                db.add(
                    TeacherFeedback(
                        teacher_user_id=teacher_id,
                        student_id=st.id,
                        exam_id=final_exam.id,
                        remark=remark,
                        note=note,
                    )
                )

        db.commit()
        print(
            f"✅ Seeded {len(students)} students, {len(subjects)} subjects, "
            f"{len(exams)} exams (750 marks), assigned {len(teachers)} teacher(s) & {len(parents)} parent(s)!"
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
