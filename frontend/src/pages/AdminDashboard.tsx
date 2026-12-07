import { FormEvent, useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { Navbar } from '../components/Navbar';

interface StudentRow {
  id: number;
  name: string;
  admission_no: string;
  grade: string;
  section: string;
}
interface ExamRow {
  id: number;
  exam_name: string;
  exam_date: string;
  max_score: number;
}
interface SubjectRow {
  id: number;
  name: string;
}
interface UserRow {
  id: number;
  email: string;
  full_name?: string | null;
  role: string;
}
interface ParentLink {
  id: number;
  parent_user_id: number;
  student_id: number;
}
interface TeacherAssign {
  id: number;
  teacher_user_id: number;
  grade: string;
  section: string;
}

type TabKey = 'students' | 'exams' | 'subjects' | 'users' | 'mappings';

export function AdminDashboard() {
  const [tab, setTab] = useState<TabKey>('students');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [parentLinks, setParentLinks] = useState<ParentLink[]>([]);
  const [teacherAssigns, setTeacherAssigns] = useState<TeacherAssign[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Form states (empty by default)
  const [sName, setSName] = useState('');
  const [sAdm, setSAdm] = useState('');
  const [sGrade, setSGrade] = useState('');
  const [sSection, setSSection] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const [eName, setEName] = useState('');
  const [eDate, setEDate] = useState('');
  const [eMax, setEMax] = useState('');

  const [subName, setSubName] = useState('');

  const [uEmail, setUEmail] = useState('');
  const [uFullName, setUFullName] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uRole, setURole] = useState('Parent');

  const [mapParentId, setMapParentId] = useState('');
  const [mapStudentId, setMapStudentId] = useState('');
  const [mapTeacherId, setMapTeacherId] = useState('');
  const [mapGrade, setMapGrade] = useState('');
  const [mapSection, setMapSection] = useState('');

  const refreshAll = async () => {
    const [st, ex, sub, us, pl, ta] = await Promise.all([
      api.get<StudentRow[]>('/admin/students'),
      api.get<ExamRow[]>('/admin/exams'),
      api.get<SubjectRow[]>('/admin/subjects'),
      api.get<UserRow[]>('/admin/users'),
      api.get<ParentLink[]>('/admin/mappings/parent-students'),
      api.get<TeacherAssign[]>('/admin/mappings/teacher-assignments'),
    ]);
    setStudents(st);
    setExams(ex);
    setSubjects(sub);
    setUsers(us);
    setParentLinks(pl);
    setTeacherAssigns(ta);
  };

  useEffect(() => {
    refreshAll().catch((err) => {
      setStatusMsg(err instanceof ApiError ? err.message : 'Failed to load admin data.');
    });
  }, []);

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setStatusMsg(null);
    try {
      await fn();
      setStatusMsg(successText);
      await refreshAll();
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : 'Action failed.');
    }
  };

  const parents = users.filter((u) => u.role === 'Parent');
  const teachers = users.filter((u) => u.role === 'Teacher');

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <Navbar />

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Total Students</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{students.length}</div>
          </div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Exams</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{exams.length}</div>
          </div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Subjects</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{subjects.length}</div>
          </div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Users</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{users.length}</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['students', '👩‍🎓 Students'],
              ['exams', '📝 Exams'],
              ['subjects', '📚 Subjects'],
              ['users', '👤 Users'],
              ['mappings', '🔗 Mappings'],
            ] as Array<[TabKey, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTab(k);
                setStatusMsg(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                tab === k
                  ? 'bg-emerald-600 text-white border-transparent'
                  : 'bg-white text-slate-600 border-emerald-100 hover:bg-emerald-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="rounded-xl px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            {statusMsg}
          </div>
        )}

        {/* Students Tab */}
        {tab === 'students' && (
          <div className="space-y-4">
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                const payload = {
                  name: sName,
                  admission_no: sAdm,
                  grade: sGrade,
                  section: sSection,
                };
                const action = editingId
                  ? runAction(() => api.put(`/admin/students/${editingId}`, payload), 'Student updated.')
                  : runAction(() => api.post('/admin/students', payload), 'Student added.');
                action.then(() => {
                  setSName('');
                  setSAdm('');
                  setSGrade('');
                  setSSection('');
                  setEditingId(null);
                });
              }}
              className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Name</label>
                <input value={sName} onChange={(e) => setSName(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Admission No</label>
                <input value={sAdm} onChange={(e) => setSAdm(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Grade</label>
                <input value={sGrade} onChange={(e) => setSGrade(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Section</label>
                <input value={sSection} onChange={(e) => setSSection(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                  {editingId ? 'Update' : 'Add Student'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setSName('');
                      setSAdm('');
                      setSGrade('');
                      setSSection('');
                    }}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs cursor-pointer"
                    title="Cancel edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>

            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-emerald-100 text-slate-500">
                    <th className="py-2">ID</th><th className="py-2">Name</th><th className="py-2">Admission No</th><th className="py-2">Grade</th><th className="py-2">Section</th><th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2">{s.id}</td>
                      <td className="py-2 font-semibold">{s.name}</td>
                      <td className="py-2 font-mono">{s.admission_no}</td>
                      <td className="py-2">{s.grade}</td>
                      <td className="py-2">{s.section}</td>
                      <td className="py-2 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(s.id);
                            setSName(s.name);
                            setSAdm(s.admission_no);
                            setSGrade(s.grade);
                            setSSection(s.section);
                          }}
                          className="text-emerald-700 hover:text-emerald-800 cursor-pointer"
                          title="Edit student"
                        >
                          <Pencil className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction(() => api.delete(`/admin/students/${s.id}`), 'Student deleted.')}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                          title="Delete student"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Exams Tab */}
        {tab === 'exams' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () => api.post('/admin/exams', { exam_name: eName, exam_date: eDate, max_score: Number(eMax) }),
                  'Exam saved.'
                );
              }}
              className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Exam Name</label>
                <input value={eName} onChange={(e) => setEName(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Exam Date</label>
                <input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Max Score</label>
                <input type="number" value={eMax} onChange={(e) => setEMax(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Add Exam
              </button>
            </form>

            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-emerald-100 text-slate-500">
                    <th className="py-2">ID</th><th className="py-2">Exam Name</th><th className="py-2">Date</th><th className="py-2">Max Score</th><th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {exams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-2">{ex.id}</td>
                      <td className="py-2 font-semibold">{ex.exam_name}</td>
                      <td className="py-2 font-mono">{ex.exam_date}</td>
                      <td className="py-2">{ex.max_score}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => runAction(() => api.delete(`/admin/exams/${ex.id}`), 'Exam deleted.')}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Subjects Tab */}
        {tab === 'subjects' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(() => api.post('/admin/subjects', { name: subName }), 'Subject added.').then(() => setSubName(''));
              }}
              className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs flex flex-wrap gap-3 items-end"
            >
              <div className="flex-1 min-w-48">
                <label className="block text-xs font-semibold text-slate-500 mb-1">Subject Name</label>
                <input value={subName} onChange={(e) => setSubName(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Add Subject
              </button>
            </form>

            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-emerald-100 text-slate-500">
                    <th className="py-2">ID</th><th className="py-2">Subject</th><th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-2">{sub.id}</td>
                      <td className="py-2 font-semibold">{sub.name}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => runAction(() => api.delete(`/admin/subjects/${sub.id}`), 'Subject deleted.')}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () => api.post('/admin/users', { email: uEmail, full_name: uFullName, password: uPassword, role: uRole }),
                  'User created.'
                ).then(() => {
                  setUEmail('');
                  setUFullName('');
                  setUPassword('');
                });
              }}
              className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
                <input type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name</label>
                <input value={uFullName} onChange={(e) => setUFullName(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Password</label>
                <input type="password" value={uPassword} onChange={(e) => setUPassword(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Role</label>
                <select value={uRole} onChange={(e) => setURole(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2">
                  <option value="Parent">Parent</option>
                  <option value="Teacher">Teacher</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Create User
              </button>
            </form>

            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-emerald-100 text-slate-500">
                    <th className="py-2">ID</th><th className="py-2">Email</th><th className="py-2">Full Name</th><th className="py-2">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2">{u.id}</td>
                      <td className="py-2 font-semibold">{u.email}</td>
                      <td className="py-2">{u.full_name || '—'}</td>
                      <td className="py-2">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">{u.role}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Mappings Tab */}
        {tab === 'mappings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Parent ↔ Student Links</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      api.post('/admin/mappings/parent-students', {
                        parent_user_id: Number(mapParentId || parents[0]?.id),
                        student_id: Number(mapStudentId || students[0]?.id),
                      }),
                    'Parent linked to student.'
                  );
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end"
              >
                <select value={mapParentId || parents[0]?.id || ''} onChange={(e) => setMapParentId(e.target.value)} className="text-xs border border-emerald-200 rounded-xl px-2.5 py-2">
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>{p.email}</option>
                  ))}
                </select>
                <select value={mapStudentId || students[0]?.id || ''} onChange={(e) => setMapStudentId(e.target.value)} className="text-xs border border-emerald-200 rounded-xl px-2.5 py-2">
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.grade}{s.section})</option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={parents.length === 0 || students.length === 0}
                  className="px-3 py-2 rounded-xl bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  Assign
                </button>
              </form>
              <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
                {parentLinks.map((l) => (
                  <div key={l.id} className="flex items-center justify-between p-2 rounded-lg bg-emerald-50/50 border border-emerald-100">
                    <span>Parent #{l.parent_user_id} → Student #{l.student_id}</span>
                    <button type="button" onClick={() => runAction(() => api.delete(`/admin/mappings/parent-students/${l.id}`), 'Link deleted.')} className="text-rose-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Teacher ↔ Class Assignments</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      api.post('/admin/mappings/teacher-assignments', {
                        teacher_user_id: Number(mapTeacherId || teachers[0]?.id),
                        grade: mapGrade,
                        section: mapSection,
                      }),
                    'Teacher assigned to class.'
                  );
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
              >
                <select value={mapTeacherId || teachers[0]?.id || ''} onChange={(e) => setMapTeacherId(e.target.value)} className="text-xs border border-emerald-200 rounded-xl px-2.5 py-2">
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>{t.email}</option>
                  ))}
                </select>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Grade</label>
                  <input value={mapGrade} onChange={(e) => setMapGrade(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-2.5 py-2" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Section</label>
                  <input value={mapSection} onChange={(e) => setMapSection(e.target.value)} className="w-full text-xs border border-emerald-200 rounded-xl px-2.5 py-2" />
                </div>
                <button
                  type="submit"
                  disabled={teachers.length === 0}
                  className="px-3 py-2 rounded-xl bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  Assign
                </button>
              </form>
              <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
                {teacherAssigns.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-2 rounded-lg bg-emerald-50/50 border border-emerald-100">
                    <span>Teacher #{a.teacher_user_id} → Grade {a.grade}{a.section}</span>
                    <button type="button" onClick={() => runAction(() => api.delete(`/admin/mappings/teacher-assignments/${a.id}`), 'Assignment deleted.')} className="text-rose-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
