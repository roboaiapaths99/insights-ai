import React, { createContext, useContext, useState } from 'react';
import { api, getToken, setToken } from '../api/client';

export interface StudentSummary {
  id: number;
  name: string;
  admission_no?: string;
  grade: string;
  section: string;
}

export interface AuthUser {
  id: number;
  email: string;
  full_name?: string | null;
  role: 'Admin' | 'Teacher' | 'Parent';
  students?: StudentSummary[];
  assignments?: { grade: string; section: string }[];
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem('auth_user');
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [user, setUser] = useState<AuthUser | null>(() => (getToken() ? loadStoredUser() : null));

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await api.post<{ access_token: string; user: AuthUser }>('/auth/login', {
      email: email.trim(),
      password,
    });
    setToken(res.access_token);
    setTokenState(res.access_token);
    localStorage.setItem('auth_user', JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    setToken(null);
    localStorage.removeItem('auth_user');
    setTokenState(null);
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, token, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
