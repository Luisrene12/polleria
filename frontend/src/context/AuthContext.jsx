import { createContext, useContext, useState, useEffect } from 'react';
import { login as apiLogin, logout as apiLogout, getCurrentUser } from '../services/authService';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      getCurrentUser()
        .then(data => setUser(data))
        .catch(() => {
          localStorage.removeItem('token');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (username, pin) => {
    const data = await apiLogin(username, pin);
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    await apiLogout();
    setUser(null);
  };

  const updateUserNegocio = (nuevoNegocio) => {
    setUser(prev => prev ? {
      ...prev,
      negocio: {
        ...(prev.negocio || {}),
        ...nuevoNegocio
      }
    } : prev);
  };

  const updateUserPermisos = (nuevosPermisos) => {
    setUser(prev => prev ? {
      ...prev,
      permisos: {
        ...(prev.permisos || {}),
        ...nuevosPermisos
      }
    } : prev);
  };

  const tienePermiso = (permiso) => {
    if (!user) return false;
    if (user.rol === 'super_admin') return true;
    const p = user.permisos;
    if (p && typeof p === 'object') {
      if (permiso in p) return Boolean(p[permiso]);
      if (permiso === 'editar' || permiso === 'eliminar') {
        const suffix = permiso === 'editar' ? '.edit' : '.delete';
        return Object.entries(p).some(([k, v]) => k.endsWith(suffix) && Boolean(v));
      }
    }
    return user.rol === 'admin';
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, updateUserNegocio, updateUserPermisos, tienePermiso }}>
      {children}
    </AuthContext.Provider>
  );
};
