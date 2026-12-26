import { create } from 'zustand';
import { authApi } from '../lib/api';

interface UserInfo {
  username: string;
  full_name: string;
  email: string;
  bio?: string;
  avatar?: string | null;
}

interface AuthState {
  isAuthenticated: boolean;
  isViewMode: boolean;
  user: UserInfo | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string, fullName: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: Partial<UserInfo>) => void;
}

// Older versions of the site signed visitors in to a shared account. Drop that
// session, because viewing no longer needs one.
if (localStorage.getItem('view_mode') === 'true') {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('auth_user');
}
localStorage.removeItem('view_mode');

// Anyone without a session is in view mode, which the server keeps read-only
const hasSession = !!localStorage.getItem('auth_token');

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: hasSession,
  isViewMode: !hasSession,
  user: (() => {
    const stored = localStorage.getItem('auth_user');
    return stored ? JSON.parse(stored) : null;
  })(),

  login: async (username: string, password: string) => {
    const data = await authApi.login(username, password);
    const userInfo: UserInfo = {
      username: data.username,
      full_name: data.full_name,
      email: data.email,
      bio: data.bio,
      avatar: data.avatar
    };
    localStorage.setItem('auth_token', data.token);
    localStorage.setItem('auth_user', JSON.stringify(userInfo));
    set({ isAuthenticated: true, isViewMode: false, user: userInfo });
  },

  register: async (username: string, email: string, password: string, fullName: string) => {
    const data = await authApi.register(username, email, password, fullName);
    const userInfo: UserInfo = {
      username: data.username,
      full_name: data.full_name,
      email: data.email,
      bio: data.bio,
      avatar: data.avatar
    };
    localStorage.setItem('auth_token', data.token);
    localStorage.setItem('auth_user', JSON.stringify(userInfo));
    set({ isAuthenticated: true, isViewMode: false, user: userInfo });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch (_) {
      // Even if server call fails, clear local state
    }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    set({ isAuthenticated: false, isViewMode: true, user: null });
  },

  updateUser: (data: Partial<UserInfo>) => {
    set((state) => {
      if (!state.user) return state;
      const updatedUser = { ...state.user, ...data };
      localStorage.setItem('auth_user', JSON.stringify(updatedUser));
      return { user: updatedUser };
    });
  },
}));
