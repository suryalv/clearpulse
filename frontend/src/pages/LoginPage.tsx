import { useState } from 'react'
import { Form, Input, Button, message, Tabs } from 'antd'
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login, register } = useAuthStore()
  const [loading, setLoading] = useState(false)

  const handleLogin = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      await login(values.email, values.password)
      navigate('/')
    } catch {
      message.error('Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (values: { email: string; username: string; password: string }) => {
    setLoading(true)
    try {
      await register(values.email, values.username, values.password)
      await login(values.email, values.password)
      navigate('/')
    } catch {
      message.error('Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-bg">
      {/* Floating decorative orbs */}
      <div style={{
        position: 'absolute', width: 300, height: 300,
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)',
        top: '20%', left: '15%', borderRadius: '50%',
        animation: 'float 6s ease-in-out infinite',
      }} />
      <div style={{
        position: 'absolute', width: 200, height: 200,
        background: 'radial-gradient(circle, rgba(6, 182, 212, 0.06) 0%, transparent 70%)',
        bottom: '30%', right: '20%', borderRadius: '50%',
        animation: 'float 8s ease-in-out infinite',
      }} />

      <div className="login-card">
        <div className="login-logo">ClearPulse</div>
        <div className="login-subtitle">AI Model Observability Platform</div>

        <Tabs
          centered
          items={[
            {
              key: 'login',
              label: 'Sign In',
              children: (
                <Form layout="vertical" onFinish={handleLogin} size="large">
                  <Form.Item name="email" rules={[{ required: true, message: 'Enter your email' }]}>
                    <Input prefix={<MailOutlined style={{ color: '#5a5a6e' }} />} placeholder="Email address" type="email" />
                  </Form.Item>
                  <Form.Item name="password" rules={[{ required: true, message: 'Enter your password' }]}>
                    <Input.Password prefix={<LockOutlined style={{ color: '#5a5a6e' }} />} placeholder="Password" />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 44, fontSize: 15 }}>
                    Sign In
                  </Button>
                </Form>
              ),
            },
            {
              key: 'register',
              label: 'Create Account',
              children: (
                <Form layout="vertical" onFinish={handleRegister} size="large">
                  <Form.Item name="email" rules={[{ required: true }]}>
                    <Input prefix={<MailOutlined style={{ color: '#5a5a6e' }} />} placeholder="Email address" type="email" />
                  </Form.Item>
                  <Form.Item name="username" rules={[{ required: true }]}>
                    <Input prefix={<UserOutlined style={{ color: '#5a5a6e' }} />} placeholder="Username" />
                  </Form.Item>
                  <Form.Item name="password" rules={[{ required: true }]}>
                    <Input.Password prefix={<LockOutlined style={{ color: '#5a5a6e' }} />} placeholder="Password" />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 44, fontSize: 15 }}>
                    Create Account
                  </Button>
                </Form>
              ),
            },
          ]}
        />
      </div>
    </div>
  )
}
