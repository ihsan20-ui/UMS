import { createContext, useContext, ReactNode, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useGetMe, login as apiLogin, type User, type LoginRequest } from "@workspace/api-client-react";
import { useToast } from "../hooks/use-toast";

interface AuthContextType {
  user: User | null; isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => void; isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [token, setToken] = useState<string | null>(localStorage.getItem("ums_token"));

  const { data: user, isLoading: isUserLoading, refetch } = useGetMe({
    query: { enabled: !!token, retry: false, staleTime: Infinity }
  });

  useEffect(() => {
    if (token) { localStorage.setItem("ums_token", token); refetch(); }
    else localStorage.removeItem("ums_token");
  }, [token, refetch]);

  const login = async (credentials: LoginRequest) => {
    try {
      const response = await apiLogin(credentials);
      setToken(response.token);
      toast({ title: "Welcome back!", description: "Successfully logged in." });
    } catch (error: any) {
      toast({ title: "Login failed", description: error.message || "Invalid credentials.", variant: "destructive" });
      throw error;
    }
  };

  const logout = () => {
    setToken(null);
    setLocation("/login");
    toast({ title: "Logged out", description: "You have been successfully logged out." });
  };

  return (
    <AuthContext.Provider value={{ user: user || null, isLoading: !!token && isUserLoading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}