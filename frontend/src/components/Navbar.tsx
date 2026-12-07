import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <header className="bg-white border border-emerald-100 rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
      <div className="flex items-center gap-3.5">
        <img src="/technula_logo.png" alt="Technula" className="h-9 w-auto object-contain" />
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">Academic Insights</h1>
          <p className="text-xs text-slate-500">
            Signed in as <strong className="text-slate-700">{user.email}</strong>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          {user.role} Portal
        </span>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      </div>
    </header>
  );
}
