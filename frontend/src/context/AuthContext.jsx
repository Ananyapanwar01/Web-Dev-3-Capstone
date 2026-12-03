import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('campushire_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('campushire_token');
    if (token && !user) {
      setLoading(true);
      API.get('/auth/me')
        .then((res) => {
          setUser(res.data.user);
          localStorage.setItem('campushire_user', JSON.stringify(res.data.user));
        })
        .catch(() => {
          localStorage.removeItem('campushire_token');
          localStorage.removeItem('campushire_user');
          setUser(null);
        })
        .finally(() => setLoading(false));
    }
  }, [user]);

  const login = async (email, password) => {
    const res = await API.post('/auth/login', { email, password });
    localStorage.setItem('campushire_token', res.data.token);
    localStorage.setItem('campushire_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (formData) => {
    const res = await API.post('/auth/register', formData);
    localStorage.setItem('campushire_token', res.data.token);
    localStorage.setItem('campushire_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('campushire_user', JSON.stringify(updatedUser));
  };

  const logout = () => {
    localStorage.removeItem('campushire_token');
    localStorage.removeItem('campushire_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
