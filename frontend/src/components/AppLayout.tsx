import { Layout, Menu, Badge } from 'antd'
import {
  DashboardOutlined,
  AppstoreOutlined,
  LineChartOutlined,
  SwapOutlined,
  BulbOutlined,
  AlertOutlined,
  BellOutlined,
  ApiOutlined,
  DatabaseOutlined,
  BarChartOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'

const { Sider, Content, Header } = Layout

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/models', icon: <AppstoreOutlined />, label: 'Applications' },
  { type: 'divider' as const },
  { key: '/performance', icon: <LineChartOutlined />, label: 'Performance' },
  { key: '/drift', icon: <SwapOutlined />, label: 'Drift' },
  { key: '/data-quality', icon: <DatabaseOutlined />, label: 'Data Quality' },
  { key: '/analytics', icon: <BarChartOutlined />, label: 'Analytics' },
  { key: '/explainability', icon: <BulbOutlined />, label: 'Insights' },
  { type: 'divider' as const },
  { key: '/rules', icon: <AlertOutlined />, label: 'Rules & Alerts' },
  { key: '/integrate', icon: <ApiOutlined />, label: 'Connect App' },
]

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={240} theme="dark" style={{ position: 'fixed', height: '100vh', left: 0, top: 0, zIndex: 10 }}>
        <div className="sidebar-logo">
          <h1>ClearPulse</h1>
          <span>AI Monitoring</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ marginTop: 12, border: 'none' }}
        />
      </Sider>
      <Layout style={{ marginLeft: 240 }}>
        <Header style={{
          background: 'rgba(10, 10, 15, 0.8)',
          backdropFilter: 'blur(12px)',
          padding: '0 32px',
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 12,
          borderBottom: '1px solid var(--border-color)',
          position: 'sticky',
          top: 0,
          zIndex: 5,
          height: 56,
        }}>
          <Badge count={0} size="small">
            <span style={{ color: '#8b8b9e', cursor: 'pointer' }}><BellOutlined style={{ fontSize: 18 }} /></span>
          </Badge>
        </Header>
        <Content style={{ padding: 32, minHeight: 'calc(100vh - 56px)' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  )
}
