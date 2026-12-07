import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { StudentSummary } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';

interface RecentExam {
  exam_name: string;
  exam_date: string;
  max_score: number;
}

interface ClassMarksResponse {
  count: number;
  items: Array<Record<string, unknown>>;
  meta: {
    grade: string;
    section: string;
    exam_name: string;
    exam_id: number | null;
    exam_date: string | null;
    max_score: number | null;
    subjects: string[];
  };
}

const REMARK_OPTIONS = ['Excellent', 'Good', 'Average', 'Needs Improvement', 'Poor'];

export function TeacherDashboard() {
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [recentExams, setRecentExams] = useState<RecentExam[]>([]);
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [examName, setExamName] = useState('Final');

  const [marksData, setMarksData] = useState<ClassMarksResponse | null>(null);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [marksError, setMarksError] = useState<string | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [remark, setRemark] = useState('Good');
  const [note, setNote] = useState('');
  const [fbMsg, setFbMsg] = useState<string | null>(null);

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Array<{ row: number; field: string; message: string }>>([]);

  const loadInitial = async () => {
    try {
      const [stList, rec] = await Promise.all([
        api.get<StudentSummary[]>('/students'),
        api.get<{ items: RecentExam[] }>('/teacher/recent-uploads'),
      ]);
      setStudents(stList || []);
      setRecentExams(rec?.items || []);

      const g0 = stList?.[0]?.grade || '6';
      const s0 = stList?.[0]?.section || 'A';
      setGrade((prev) => prev || String(g0));
      setSection((prev) => prev || String(s0));
      if (rec?.items?.[0]?.exam_name) {
        setExamName((prev) => prev || rec.items[0].exam_name);
      }
    } catch {
      setStudents([]);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  const grades = useMemo(
    () => Array.from(new Set(students.map((s) => String(s.grade)).filter(Boolean))).sort(),
    [students]
  );
  const sections = useMemo(
    () => Array.from(new Set(students.map((s) => String(s.section)).filter(Boolean))).sort(),
    [students]
  );
  const examOptions = useMemo(() => {
    const names = Array.from(new Set(recentExams.map((e) => e.exam_name).filter(Boolean)));
    return names.length > 0 ? names : ['Final'];
  }, [recentExams]);

  const fetchClassMarks = async (g: string, sec: string, ex: string) => {
    if (!g || !sec || !ex) return;
    setLoadingMarks(true);
    setMarksError(null);
    try {
      const res = await api.get<ClassMarksResponse>(
        `/teacher/class-marks?grade=${encodeURIComponent(g)}&section=${encodeURIComponent(sec)}&exam_name=${encodeURIComponent(ex)}`
      );
      setMarksData(res);
      if (res.items.length > 0) {
        const firstSid = Number(res.items[0].student_id);
        setSelectedStudentId(firstSid);
        setRemark(String(res.items[0].teacher_remark || 'Good'));
        setNote(String(res.items[0].special_note || ''));
      }
    } catch (err) {
      setMarksData(null);
      setMarksError(err instanceof ApiError ? err.message : 'Could not load class marks.');
    } finally {
      setLoadingMarks(false);
    }
  };

  useEffect(() => {
    fetchClassMarks(grade, section, examName);
  }, [grade, section, examName]);

  const handleSelectFeedbackStudent = (sid: number) => {
    setSelectedStudentId(sid);
    const row = marksData?.items.find((r) => Number(r.student_id) === sid);
    setRemark(String(row?.teacher_remark || 'Good'));
    setNote(String(row?.special_note || ''));
    setFbMsg(null);
  };

  const handleSaveFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !marksData?.meta?.exam_id) {
      setFbMsg('Select a valid student and exam with marks.');
      return;
    }
    setFbMsg(null);
    try {
      await api.post('/teacher/feedback', {
        student_id: selectedStudentId,
        exam_id: marksData.meta.exam_id,
        remark,
        note: note.trim(),
      });
      setFbMsg('Feedback saved.');
      await fetchClassMarks(grade, section, examName);
    } catch (err) {
      setFbMsg(err instanceof ApiError ? err.message : 'Failed to save feedback.');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const csvText = await api.downloadText('/teacher/template');
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'marks_template.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setUploadMsg('Template not available.');
    }
  };

  const handleUploadCsv = async () => {
    if (!csvFile) return;
    setUploadMsg(null);
    setUploadErrors([]);
    const form = new FormData();
    form.append('file', csvFile);
    try {
      const res = await api.post<{ uploaded_rows: number }>('/teacher/upload-marks', form);
      setUploadMsg(`Uploaded ${res.uploaded_rows} rows successfully.`);
      setCsvFile(null);
      await loadInitial();
      await fetchClassMarks(grade, section, examName);
    } catch (err) {
      if (err instanceof ApiError && err.detail && typeof err.detail === 'object' && 'errors' in err.detail) {
        setUploadErrors((err.detail as { errors: Array<{ row: number; field: string; message: string }> }).errors);
        setUploadMsg('Validation failed. Check the errors below.');
      } else {
        setUploadMsg(err instanceof ApiError ? err.message : 'Upload failed.');
      }
    }
  };

  const subjects = marksData?.meta?.subjects || [];
  const items = marksData?.items || [];
  const classAvg = useMemo(() => {
    if (items.length === 0) return '—';
    const sum = items.reduce((acc, r) => acc + Number(r.percentage || 0), 0);
    return `${(sum / items.length).toFixed(1)}%`;
  }, [items]);

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <Navbar />

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Selected Class</div>
            <div className="text-xl font-bold text-emerald-700 mt-1">
              Grade {grade || '—'} · Section {section || '—'}
            </div>
          </div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Selected Exam</div>
            <div className="text-xl font-bold text-slate-900 mt-1">
              {examName} {marksData?.meta?.exam_date ? `(${marksData.meta.exam_date})` : ''}
            </div>
          </div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">Class Average</div>
            <div className="text-xl font-bold text-slate-900 mt-1">
              {classAvg} ({items.length} Students)
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Grade</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full text-sm font-semibold border border-emerald-200 rounded-xl px-3 py-2"
            >
              {(grades.length ? grades : ['6']).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Section</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full text-sm font-semibold border border-emerald-200 rounded-xl px-3 py-2"
            >
              {(sections.length ? sections : ['A']).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Exam</label>
            <select
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              className="w-full text-sm font-semibold border border-emerald-200 rounded-xl px-3 py-2"
            >
              {examOptions.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Class Marks Table */}
        <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Class Marks Table</h3>
          {marksError ? (
            <div className="rounded-xl px-3.5 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {marksError}
            </div>
          ) : loadingMarks ? (
            <p className="text-xs text-slate-500">Loading class marks...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500">No marks found for this class and exam yet.</p>
          ) : (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-emerald-100 text-slate-500">
                    <th className="py-2 pr-3">Admission</th>
                    <th className="py-2 pr-3">Student</th>
                    {subjects.map((sub) => (
                      <th key={sub} className="py-2 pr-3">
                        {sub}
                      </th>
                    ))}
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2 pr-3">%</th>
                    <th className="py-2 pr-3">Remark</th>
                    <th className="py-2">Special Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {items.map((row) => (
                    <tr key={String(row.student_id)}>
                      <td className="py-2 pr-3 font-mono text-slate-600">{String(row.admission_no)}</td>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{String(row.student_name)}</td>
                      {subjects.map((sub) => (
                        <td key={sub} className="py-2 pr-3 font-mono">
                          {Number(row[sub] ?? 0)}
                        </td>
                      ))}
                      <td className="py-2 pr-3 font-mono font-semibold">{Number(row.total ?? 0)}</td>
                      <td className="py-2 pr-3 font-mono font-bold text-emerald-700">{Number(row.percentage ?? 0)}%</td>
                      <td className="py-2 pr-3">
                        {row.teacher_remark ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                            {String(row.teacher_remark)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2 text-slate-600 max-w-xs truncate">{String(row.special_note || '—')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Feedback Editor + CSV Upload */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSaveFeedback} className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Teacher Feedback</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Student</label>
                <select
                  value={selectedStudentId ?? ''}
                  onChange={(e) => handleSelectFeedbackStudent(Number(e.target.value))}
                  className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2"
                >
                  {items.map((r) => (
                    <option key={String(r.student_id)} value={Number(r.student_id)}>
                      {String(r.student_name)} ({String(r.admission_no)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Remark</label>
                <select
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  className="w-full text-xs border border-emerald-200 rounded-xl px-3 py-2"
                >
                  {REMARK_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Special Note</label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full text-xs border border-emerald-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            {fbMsg && <p className="text-xs font-medium text-emerald-700">{fbMsg}</p>}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Save Feedback
            </button>
          </form>

          <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Upload Marks CSV</h3>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Template
              </button>
            </div>
            <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-4 space-y-3">
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600"
              />
              <button
                type="button"
                disabled={!csvFile}
                onClick={handleUploadCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Marks
              </button>
            </div>
            {uploadMsg && <p className="text-xs font-medium text-slate-700">{uploadMsg}</p>}
            {uploadErrors.length > 0 && (
              <div className="max-h-32 overflow-y-auto text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 space-y-1">
                {uploadErrors.map((er, i) => (
                  <div key={i}>
                    Row {er.row} ({er.field}): {er.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
