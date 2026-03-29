import { create } from 'zustand'
import api from '../utils/api'

interface AuthState {
  token: string | null
  user: { id: number; email: string; username: string } | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, username: string, password: string) => Promise<void>
  logout: () => void
  fetchMe: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('clearpulse_token'),
  user: null,

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('clearpulse_token', data.access_token)
    set({ token: data.access_token })
  },

  register: async (email, username, password) => {
    await api.post('/auth/register', { email, username, password })
  },

  logout: () => {
    localStorage.removeItem('clearpulse_token')
    set({ token: null, user: null })
  },

  fetchMe: async () => {
    const { data } = await api.get('/auth/me')
    set({ user: data })
  },
}))
