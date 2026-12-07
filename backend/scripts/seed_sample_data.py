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


def main() -> None:
    print("\n=== Seeding Sample Academic Data ===\n")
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
        subjects: dict[str, Subject] = {}
        for nm in subject_names:
            sub = db.query(Subject).filter(Subject.name == nm).first()
            if not sub:
                sub = Subject(name=nm)
                db.add(sub)
                db.flush()
            subjects[nm] = sub

        # 2. Students (Grade 6A)
        student_defs = [
            ("GVPS-6A-001", "Aarav Sharma", "6", "A"),
            ("GVPS-6A-002", "Diya Patel", "6", "A"),
            ("GVPS-6A-003", "Rohan Verma", "6", "A"),
            ("GVPS-6A-004", "Ananya Iyer", "6", "A"),
            ("GVPS-6A-005", "Kabir Nair", "6", "A"),
            ("GVPS-6A-006", "Meera Joshi", "6", "A"),
        ]
        students: dict[str, StudentDB] = {}
        for adm, name, grade, section in student_defs:
            st = db.query(StudentDB).filter(StudentDB.admission_no == adm).first()
            if not st:
                st = StudentDB(name=name, admission_no=adm, grade=grade, section=section)
                db.add(st)
                db.flush()
            students[adm] = st

        # 3. Exams
        exam_defs = [
            ("Unit 1", date(2025, 10, 15), 100),
            ("Mid Term", date(2025, 12, 10), 100),
            ("Final", date(2026, 3, 5), 100),
        ]
        exams: dict[str, Exam] = {}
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
            exams[exam_name] = ex

        # 4. Marks (Mathematics, Science, English, Social Studies, Computer Science)
        sample_scores = {
            "Unit 1": {
                "GVPS-6A-001": [84, 80, 78, 68, 90],
                "GVPS-6A-002": [92, 88, 86, 84, 91],
                "GVPS-6A-003": [72, 70, 74, 76, 75],
                "GVPS-6A-004": [86, 84, 88, 82, 85],
                "GVPS-6A-005": [64, 62, 68, 70, 66],
                "GVPS-6A-006": [78, 76, 82, 80, 79],
            },
            "Mid Term": {
                "GVPS-6A-001": [88, 84, 81, 71, 93],
                "GVPS-6A-002": [94, 90, 88, 85, 92],
                "GVPS-6A-003": [74, 72, 76, 78, 77],
                "GVPS-6A-004": [87, 86, 90, 84, 86],
                "GVPS-6A-005": [66, 65, 70, 72, 68],
                "GVPS-6A-006": [80, 78, 84, 82, 81],
            },
            "Final": {
                "GVPS-6A-001": [92, 88, 84, 74, 96],
                "GVPS-6A-002": [96, 93, 90, 88, 94],
                "GVPS-6A-003": [76, 74, 78, 80, 79],
                "GVPS-6A-004": [89, 87, 92, 85, 88],
                "GVPS-6A-005": [68, 66, 72, 75, 70],
                "GVPS-6A-006": [82, 80, 86, 84, 83],
            },
        }

        for exam_name, adm_map in sample_scores.items():
            ex = exams[exam_name]
            for adm, vals in adm_map.items():
                st = students[adm]
                for sub_name, score in zip(subject_names, vals):
                    sub = subjects[sub_name]
                    m = (
                        db.query(Mark)
                        .filter(
                            Mark.exam_id == ex.id,
                            Mark.student_id == st.id,
                            Mark.subject_id == sub.id,
                        )
                        .first()
                    )
                    if not m:
                        m = Mark(
                            exam_id=ex.id,
                            student_id=st.id,
                            subject_id=sub.id,
                            marks_obtained=float(score),
                            max_marks=100.0,
                        )
                        db.add(m)
                    else:
                        m.marks_obtained = float(score)
                        m.max_marks = 100.0

        # 5. Parent & Teacher Mappings (if demo users exist)
        parent_user = db.query(UserDB).filter(UserDB.email == "parent@example.com").first()
        teacher_user = db.query(UserDB).filter(UserDB.email == "teacher@example.com").first()
        aarav = students["GVPS-6A-001"]

        if parent_user:
            link = (
                db.query(ParentStudentDB)
                .filter(
                    ParentStudentDB.parent_user_id == parent_user.id,
                    ParentStudentDB.student_id == aarav.id,
                )
                .first()
            )
            if not link:
                db.add(ParentStudentDB(parent_user_id=parent_user.id, student_id=aarav.id))

        if teacher_user:
            assign = (
                db.query(TeacherAssignmentDB)
                .filter(
                    TeacherAssignmentDB.teacher_user_id == teacher_user.id,
                    TeacherAssignmentDB.grade == "6",
                    TeacherAssignmentDB.section == "A",
                )
                .first()
            )
            if not assign:
                db.add(TeacherAssignmentDB(teacher_user_id=teacher_user.id, grade="6", section="A"))

            # 6. Teacher Feedback for Aarav on Final exam
            final_exam = exams["Final"]
            fb = (
                db.query(TeacherFeedback)
                .filter(
                    TeacherFeedback.student_id == aarav.id,
                    TeacherFeedback.exam_id == final_exam.id,
                    TeacherFeedback.teacher_user_id == teacher_user.id,
                )
                .first()
            )
            if not fb:
                db.add(
                    TeacherFeedback(
                        teacher_user_id=teacher_user.id,
                        student_id=aarav.id,
                        exam_id=final_exam.id,
                        remark="Excellent",
                        note="Curious learner in lab sessions and class discussions. Encourage structured bullet-point outlines in Social Studies.",
                    )
                )

        db.commit()
        print("✅ Sample subjects, 6 students, 3 exams, 90 marks, mappings, and teacher feedback seeded!")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
