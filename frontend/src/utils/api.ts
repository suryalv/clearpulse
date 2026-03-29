import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1',
})

// No auth required — all endpoints work without login
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('clearpulse_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export default api
