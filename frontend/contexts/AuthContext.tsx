"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import Cookies from "js-cookie";
import { authApi } from "@/services/api";
import type { User } from "@/types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (emailOrId: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const token = Cookies.get("access_token");
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data);
    } catch {
      Cookies.remove("access_token");
      Cookies.remove("refresh_token");
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (emailOrId: string, password: string) => {
    const { data } = await authApi.login(emailOrId, password);
    Cookies.set("access_token", data.access_token, { expires: 1 / 3 }); // 8 hours
    Cookies.set("refresh_token", data.refresh_token, { expires: 7 });
    const me = await authApi.me();
    setUser(me.data);
  };

  const logout = async () => {
    const rt = Cookies.get("refresh_token");
    if (rt) {
      try {
        await authApi.logout(rt);
      } catch {
        // ignore errors during logout
      }
    }
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    setUser(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
