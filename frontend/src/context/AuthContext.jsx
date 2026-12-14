import React, { createContext, useContext, useMemo, useState } from "react";
import { decodeToken, isExpired } from "react-jwt";

export const AuthContext = createContext(null);

const readStoredToken = () => {
  const stored = localStorage.getItem("access_token");
  if (!stored) return null;
  if (isExpired(stored)) {
    localStorage.removeItem("access_token");
    return null;
  }
  return stored;
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(readStoredToken);

  const user = useMemo(() => {
    if (!token) return null;
    try {
      return decodeToken(token);
    } catch {
      return null;
    }
  }, [token]);

  const login = (newToken) => {
    localStorage.setItem("access_token", newToken);
    setToken(newToken);
  };

  const logout = () => {
    localStorage.removeItem("access_token");
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        userId: user?.id ? String(user.id) : null,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
