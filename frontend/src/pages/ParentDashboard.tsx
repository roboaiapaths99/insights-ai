import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { StudentSummary, useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';

interface SubjectBarItem {
  subject: string;
  score: number;
  max_score: number;
  percentage: number;
}

interface TrendItem {
  exam_name: string;
  exam_date: string;
  percentage: number;
}

interface StudentVsClassItem {
  subject: string;
  student_percentage: number;
  class_average_percentage: number;
  subject_max_percentage: number;
  subject_min_percentage: number;
  delta: number;
}

interface HighlightItem {
  subject: string;
  type: 'TOP' | 'BOTTOM';
  rank: number;
  class_size: number;
  student_score: number;
  student_max_score: number;
  student_percentage: number;
  topper_score: number;
  topper_max_score: number;
  topper_percentage: number;
  class_average_percentage: number;
}

interface ClassTrendItem {
  exam_name: string;
  exam_date: string;
  class_average: number;
  topper: number;
  bottom: number;
}

interface ParentDashboardPayload {
  student: StudentSummary;
  metrics: {
    overall_average?: number;
    strongest_subject?: string;
    strongest_percentage?: number;
    weakest_subject?: string;
    weakest_percentage?: number;
    trend_label?: string;
    trend_explanation?: string;
    trend_delta_percentage_points?: number;
  };
  subject_bar: SubjectBarItem[];
  overall_trend: TrendItem[];
  teacher_feedback?: {
    exam_id?: number;
    exam_name?: string;
    remark?: string;
    note?: string;
  } | null;
  class_summary?: {
    exam_name?: string;
    exam_date?: string;
    class_size?: number;
    class_avg?: number;
    student_percentage?: number;
    topper?: { name?: string; percentage?: number; subject_marks?: SubjectBarItem[] } | null;
    bottom?: { name?: string; percentage?: number; subject_marks?: SubjectBarItem[] } | null;
  };
  student_vs_class_subject_avg?: StudentVsClassItem[];
  highlights?: HighlightItem[];
  class_trend?: ClassTrendItem[];
}

export function ParentDashboard() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentSummary[]>(() => user?.students || []);
  const [loadingStudents, setLoadingStudents] = useState(!user?.students);
  const [selectedId, setSelectedId] = useState<number | null>(() => user?.students?.[0]?.id ?? null);
  const [selectedExam, setSelectedExam] = useState<string>('Final');

  const [dash, setDash] = useState<ParentDashboardPayload | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const [aiCache, setAiCache] = useState<Record<string, string>>({});
  const [loadingAi, setLoadingAi] = useState(false);
  const [showTrendInfo, setShowTrendInfo] = useState(false);

  useEffect(() => {
    if (user?.role === 'Parent' && Array.isArray(user.students)) {
      setStudents(user.students);
      setSelectedId(user.students[0]?.id ?? null);
      setLoadingStudents(false);
      return;
    }
    setLoadingStudents(true);
    api
      .get<StudentSummary[]>('/students')
      .then((list) => {
        setStudents(list || []);
        setSelectedId((prev) => prev ?? list?.[0]?.id ?? null);
      })
      .catch(() => setStudents([]))
      .finally(() => setLoadingStudents(false));
  }, [user]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoadingDash(true);
    setDashError(null);
    api
      .get<ParentDashboardPayload>(`/dashboard/parent/${selectedId}?exam_name=${encodeURIComponent(selectedExam)}`)
      .then((res) => {
        if (!active) return;
        setDash(res);
        const exams = (res.overall_trend || []).map((t) => t.exam_name).filter(Boolean);
        if (exams.length > 0 && !exams.includes(selectedExam)) {
          setSelectedExam(exams[exams.length - 1]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setDashError(err?.message || 'Could not load dashboard data.');
      })
      .finally(() => {
        if (active) setLoadingDash(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, selectedExam]);

  useEffect(() => {
    if (!selectedId || dash?.metrics?.overall_average === undefined) return;
    const key = `${selectedId}:${selectedExam}`;
    if (aiCache[key]) return;
    let active = true;
    setLoadingAi(true);
    api
      .post<{ summary: string }>(`/insights/${selectedId}/ai-insights?exam_name=${encodeURIComponent(selectedExam)}`, dash)
      .then((res) => {
        if (active) setAiCache((prev) => ({ ...prev, [key]: res.summary || 'No summary returned.' }));
      })
      .catch(() => {
        if (active) setAiCache((prev) => ({ ...prev, [key]: 'Could not generate summary at this time.' }));
      })
      .finally(() => {
        if (active) setLoadingAi(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, selectedExam, dash?.metrics?.overall_average, aiCache]);

  const examOptions = useMemo(
    () => (dash?.overall_trend || []).map((t) => t.exam_name).filter(Boolean),
    [dash]
  );

  const barChartData = useMemo(() => {
    const svcMap = new Map((dash?.student_vs_class_subject_avg || []).map((r) => [r.subject, r]));
    return (dash?.subject_bar || []).map((s) => {
      const cmp = svcMap.get(s.subject);
      return {
        subject: s.subject,
        Student: s.percentage,
        'Class Avg': cmp?.class_average_percentage ?? 0,
        'Class Max': cmp?.subject_max_percentage ?? 0,
        'Class Min': cmp?.subject_min_percentage ?? 0,
      };
    });
  }, [dash]);

  const trendChartData = useMemo(() => {
    const clsMap = new Map((dash?.class_trend || []).map((c) => [c.exam_name, c]));
    return (dash?.overall_trend || []).map((t) => {
      const cls = clsMap.get(t.exam_name);
      return {
        exam: t.exam_name,
        Student: t.percentage,
        'Class Avg': cls?.class_average ?? null,
        Topper: cls?.topper ?? null,
      };
    });
  }, [dash]);

  const aiText = selectedId ? aiCache[`${selectedId}:${selectedExam}`] : '';
  const metrics = dash?.metrics || {};
  const classSummary = dash?.class_summary || {};
  const hasMetrics = metrics.overall_average !== undefined;

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <Navbar />

        {loadingStudents ? (
          <div className="bg-white border border-emerald-100 rounded-2xl p-8 text-center text-sm text-slate-500">
            Loading student profile...
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white border border-emerald-100 rounded-2xl p-8 text-center shadow-xs space-y-1">
            <h3 className="text-base font-bold text-slate-900">No Students Linked Yet</h3>
            <p className="text-xs text-slate-500">
              No students are mapped to your account yet. Please contact the school administrator.
            </p>
          </div>
        ) : (
          <>
            {/* Student & Exam Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white border border-emerald-100 rounded-2xl px-4 py-3 shadow-xs">
                <label className="block text-xs font-semibold text-slate-500 mb-1">Select Student</label>
                <select
                  value={selectedId ?? ''}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="w-full text-sm font-semibold text-slate-900 bg-white border border-emerald-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Grade {s.grade}
                      {s.section})
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-emerald-100 rounded-2xl px-4 py-3 shadow-xs">
                <label className="block text-xs font-semibold text-slate-500 mb-1">Select Exam</label>
                <select
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="w-full text-sm font-semibold text-slate-900 bg-white border border-emerald-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {(examOptions.length > 0 ? examOptions : [selectedExam]).map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {dashError && (
              <div className="rounded-xl p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {dashError}
              </div>
            )}

            {loadingDash && !dash ? (
              <div className="bg-white border border-emerald-100 rounded-2xl p-8 text-center text-sm text-slate-500">
                Loading analytics...
              </div>
            ) : !hasMetrics ? (
              <div className="bg-white border border-emerald-100 rounded-2xl p-8 text-center text-sm text-slate-500">
                No assessment data is available yet for this student.
              </div>
            ) : (
              <>
                {/* 4 Executive KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
                    <div className="text-xs text-slate-500">Overall Average</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1">{metrics.overall_average}%</div>
                    {classSummary.student_percentage !== undefined && (
                      <div className="text-xs text-emerald-600 font-medium mt-0.5">
                        {selectedExam}: {classSummary.student_percentage}%
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
                    <div className="text-xs text-slate-500">Strongest Subject</div>
                    <div className="text-lg font-bold text-emerald-700 mt-1 truncate">{metrics.strongest_subject}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{metrics.strongest_percentage}%</div>
                  </div>

                  <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
                    <div className="text-xs text-slate-500">Needs Attention</div>
                    <div className="text-lg font-bold text-amber-600 mt-1 truncate">{metrics.weakest_subject}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{metrics.weakest_percentage}%</div>
                  </div>

                  <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
                    <div className="text-xs text-slate-500">Trend</div>
                    <div className="text-lg font-bold text-emerald-700 mt-1">{metrics.trend_label}</div>
                    <button
                      type="button"
                      onClick={() => setShowTrendInfo((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700 mt-0.5 cursor-pointer"
                    >
                      {metrics.trend_delta_percentage_points !== undefined
                        ? `${metrics.trend_delta_percentage_points > 0 ? '+' : ''}${metrics.trend_delta_percentage_points} pts`
                        : 'How calculated'}
                      {showTrendInfo ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {showTrendInfo && metrics.trend_explanation && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs text-slate-700">
                    <strong className="text-emerald-800">Trend Calculation:</strong> {metrics.trend_explanation}
                  </div>
                )}

                {/* Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Subject-wise Performance</h3>
                      <p className="text-xs text-slate-500">Student vs Class Average vs Max ({selectedExam})</p>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" />
                          <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar dataKey="Student" fill="#059669" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="Class Avg" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="Class Max" fill="#0d9488" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Overall Performance Trend</h3>
                      <p className="text-xs text-slate-500">Student vs Class Average vs Topper across exams</p>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" />
                          <XAxis dataKey="exam" tick={{ fontSize: 12, fill: '#475569' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Line type="monotone" dataKey="Student" stroke="#059669" strokeWidth={3} dot={{ r: 4 }} />
                          <Line type="monotone" dataKey="Class Avg" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 4" />
                          <Line type="monotone" dataKey="Topper" stroke="#0d9488" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Class Comparison & Rank Highlights */}
                {classSummary.class_avg !== undefined && classSummary.class_avg !== null && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">Subject Benchmark ({selectedExam})</h3>
                        <span className="text-xs text-slate-500">
                          Class Avg: <strong>{classSummary.class_avg}%</strong> · Topper:{' '}
                          <strong>{classSummary.topper?.percentage ?? '—'}%</strong>
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead>
                            <tr className="border-b border-emerald-100 text-slate-500">
                              <th className="py-2">Subject</th>
                              <th className="py-2">Student %</th>
                              <th className="py-2">Class Avg %</th>
                              <th className="py-2">Max %</th>
                              <th className="py-2">Min %</th>
                              <th className="py-2">Delta</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-50">
                            {(dash?.student_vs_class_subject_avg || []).map((row) => (
                              <tr key={row.subject}>
                                <td className="py-2 font-semibold text-slate-800">{row.subject}</td>
                                <td className="py-2 font-mono font-bold text-emerald-700">{row.student_percentage}%</td>
                                <td className="py-2 font-mono text-slate-500">{row.class_average_percentage}%</td>
                                <td className="py-2 font-mono text-slate-500">{row.subject_max_percentage}%</td>
                                <td className="py-2 font-mono text-slate-500">{row.subject_min_percentage}%</td>
                                <td
                                  className={`py-2 font-mono font-bold ${
                                    row.delta >= 0 ? 'text-emerald-600' : 'text-amber-600'
                                  }`}
                                >
                                  {row.delta >= 0 ? '+' : ''}
                                  {row.delta}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Rank Highlights</h3>
                      {dash?.highlights && dash.highlights.length > 0 ? (
                        <div className="space-y-2">
                          {dash.highlights.map((h) => (
                            <div
                              key={`${h.subject}-${h.type}`}
                              className={`p-3 rounded-xl border text-xs ${
                                h.type === 'TOP'
                                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                                  : 'bg-amber-50/70 border-amber-200 text-slate-800'
                              }`}
                            >
                              <div className="font-bold">
                                {h.type === 'TOP' ? '🏆 Top 5' : '📌 Bottom 5'} in {h.subject} · Rank {h.rank}/
                                {h.class_size}
                              </div>
                              <div className="text-slate-600 mt-0.5">
                                Score: {h.student_score}/{h.student_max_score} ({h.student_percentage}%) · Class Avg:{' '}
                                {h.class_average_percentage}%
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">No Top 5 / Bottom 5 highlights for this exam.</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Gemini AI Summary + Teacher Feedback */}
                <div className="bg-white border border-emerald-100 rounded-2xl p-5 shadow-xs grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                      <Sparkles className="w-4 h-4" />
                      Academic Guidance
                    </div>
                    {loadingAi && !aiText ? (
                      <p className="text-xs text-slate-500">Generating personalized guidance...</p>
                    ) : (
                      <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {aiText}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl p-4 bg-emerald-50 border border-emerald-200 space-y-2 self-start">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">Teacher Feedback</h4>
                    <div className="text-xs text-slate-700">
                      <strong>Remark:</strong> {dash?.teacher_feedback?.remark || '—'}
                    </div>
                    <div className="text-xs text-slate-700 leading-relaxed">
                      <strong>Special Note:</strong> {dash?.teacher_feedback?.note || 'No special note added yet.'}
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
