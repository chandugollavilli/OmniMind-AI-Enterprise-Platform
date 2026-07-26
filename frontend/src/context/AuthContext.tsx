import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, tokens } from '../lib/api';
import { useNavigate } from 'react-router-dom';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  workspaces: Array<{
    id: string;
    name: string;
    role: string;
    projects: Array<{ id: string; name: string }>;
  }>;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (credentials: any) => Promise<void>;
  register: (userDetails: any) => Promise<void>;
  logout: () => Promise<void>;
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string | null) => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchProfile = async () => {
    try {
      const response = await apiRequest('/auth/profile');
      if (response && response.status === 'success') {
        const u = response.data.user;
        setUser(u);
        if (u.workspaces && u.workspaces.length > 0) {
          setActiveWorkspaceId(u.workspaces[0].id);
          if (u.workspaces[0].projects && u.workspaces[0].projects.length > 0) {
            setActiveProjectId(u.workspaces[0].projects[0].id);
          }
        }
      }
    } catch (err) {
      tokens.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (tokens.getAccess()) {
      fetchProfile();
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (credentials: any) => {
    setIsLoading(true);
    try {
      const response = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });

      if (response && response.status === 'success') {
        const { accessToken, refreshToken, user: u } = response.data;
        tokens.set(accessToken, refreshToken);
        setUser(u);
        if (u.workspaces && u.workspaces.length > 0) {
          setActiveWorkspaceId(u.workspaces[0].id);
          if (u.workspaces[0].projects && u.workspaces[0].projects.length > 0) {
            setActiveProjectId(u.workspaces[0].projects[0].id);
          }
        }
        navigate('/chat');
      }
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  };

  const register = async (userDetails: any) => {
    setIsLoading(true);
    try {
      const response = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userDetails),
      });

      if (response && response.status === 'success') {
        navigate('/login');
      }
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    try {
      const refresh = tokens.getRefresh();
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: refresh }),
      });
    } catch (e) {
      // Ignore errors on logout
    } finally {
      tokens.clear();
      setUser(null);
      setActiveWorkspaceId(null);
      setActiveProjectId(null);
      navigate('/login');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
        activeWorkspaceId,
        setActiveWorkspaceId,
        activeProjectId,
        setActiveProjectId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
