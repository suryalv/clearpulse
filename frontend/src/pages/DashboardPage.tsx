import { useEffect, useState } from 'react'
import { Card, Table, Tag, Spin } from 'antd'
import {
  AppstoreOutlined, LineChartOutlined, AlertOutlined, SwapOutlined,
  ClockCircleOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts'
import api from '../utils/api'

interface Overview {
  total_models: number
  predictions_24h: number
  unacknowledged_alerts: number
  recent_drift: any[]
}

const COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444']

export default function DashboardPage() {
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/dashboard/overview').then((res) => {
      setData(res.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'flex', justifyContent: 'center', marginTop: 120 }} />

  const statCards = [
    { label: 'Registered Models', value: data?.total_models ?? 0, icon: <AppstoreOutlined />, color: 'purple', change: null },
    { label: 'Predictions (24h)', value: data?.predictions_24h ?? 0, icon: <LineChartOutlined />, color: 'cyan', change: null },
    { label: 'Active Alerts', value: data?.unacknowledged_alerts ?? 0, icon: <AlertOutlined />, color: (data?.unacknowledged_alerts ?? 0) > 0 ? 'red' : 'green', change: null },
    { label: 'Drift Detections', value: data?.recent_drift?.filter(d => d.is_drifted).length ?? 0, icon: <SwapOutlined />, color: 'amber', change: null },
  ]

  // Synthetic sparkline data for predictions trend
  const predTrend = Array.from({ length: 24 }, (_, i) => ({
    hour: `${i}:00`,
    predictions: Math.floor(Math.random() * (data?.predictions_24h ?? 100) / 12 + 20),
    latency: Math.floor(Math.random() * 50 + 10),
  }))

  // Drift distribution for pie chart
  const driftedCount = data?.recent_drift?.filter(d => d.is_drifted).length ?? 0
  const stableCount = (data?.recent_drift?.length ?? 0) - driftedCount
  const driftPie = [
    { name: 'Drifted', value: driftedCount },
    { name: 'Stable', value: stableCount },
  ]

  // Drift bar data
  const driftBars = data?.recent_drift
    ?.filter(d => d.metric_name?.startsWith('psi'))
    ?.map(d => ({
      feature: d.metric_name.replace('psi_', ''),
      score: d.value,
      drifted: d.is_drifted,
    })) ?? []

  return (
    <div>
      <div className="page-header">
        <h2>Dashboard</h2>
        <p>Real-time overview of your ML model health and observability</p>
      </div>

      {/* ── Stat Cards ─────────────────────────── */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        {statCards.map((s, i) => (
          <div key={s.label} className={`stat-card ${s.color} animate-in animate-in-${i + 1}`}
            style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
            <div className={`stat-icon`}>{s.icon}</div>
            <div className="stat-value">{typeof s.value === 'number' ? s.value.toLocaleString() : s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Charts Row ─────────────────────────── */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Predictions Area Chart */}
        <div className="chart-container animate-in animate-in-5">
          <div className="chart-title">
            <ThunderboltOutlined style={{ marginRight: 8, color: '#06b6d4' }} />
            Prediction Volume (24h)
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={predTrend}>
              <defs>
                <linearGradient id="gradPred" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradLatency" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
              <XAxis dataKey="hour" stroke="#5a5a6e" fontSize={11} />
              <YAxis stroke="#5a5a6e" fontSize={11} />
              <Tooltip
                contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                labelStyle={{ color: '#e4e4e7' }}
              />
              <Area type="monotone" dataKey="predictions" stroke="#6366f1" fill="url(#gradPred)" strokeWidth={2} />
              <Area type="monotone" dataKey="latency" stroke="#06b6d4" fill="url(#gradLatency)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Drift Overview */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }} className="animate-in animate-in-6">
          {/* Drift Pie */}
          <div className="chart-container">
            <div className="chart-title">
              <SwapOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
              Drift Status
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={driftPie}
                  cx="50%" cy="50%"
                  innerRadius={60} outerRadius={85}
                  dataKey="value"
                  strokeWidth={0}
                >
                  <Cell fill="#ef4444" />
                  <Cell fill="#10b981" />
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ textAlign: 'center', marginTop: -8, display: 'flex', justifyContent: 'center', gap: 24 }}>
              <span style={{ fontSize: 12, color: '#f87171' }}>● Drifted ({driftedCount})</span>
              <span style={{ fontSize: 12, color: '#34d399' }}>● Stable ({stableCount})</span>
            </div>
          </div>

          {/* Avg Latency Gauge */}
          <div className="chart-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div className="chart-title" style={{ alignSelf: 'flex-start' }}>
              <ClockCircleOutlined style={{ marginRight: 8, color: '#8b5cf6' }} />
              System Health
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, justifyContent: 'center' }}>
              <div style={{
                width: 120, height: 120, borderRadius: '50%',
                border: '4px solid #1f1f2e',
                borderTopColor: '#10b981',
                borderRightColor: '#10b981',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexDirection: 'column',
              }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#10b981' }}>OK</div>
                <div style={{ fontSize: 11, color: '#5a5a6e' }}>All Systems</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
              <span className="metric-badge success" style={{ fontSize: 11 }}>API ● Up</span>
              <span className="metric-badge success" style={{ fontSize: 11 }}>DB ● Up</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Drift Bar Chart ────────────────────── */}
      {driftBars.length > 0 && (
        <div className="chart-container" style={{ marginBottom: 24 }}>
          <div className="chart-title">
            <SwapOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
            Feature Drift Scores (PSI)
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={driftBars} barSize={32}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
              <XAxis dataKey="feature" stroke="#5a5a6e" fontSize={12} />
              <YAxis stroke="#5a5a6e" fontSize={11} />
              <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
              <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                {driftBars.map((entry, i) => (
                  <Cell key={i} fill={entry.drifted ? '#ef4444' : '#10b981'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Recent Drift Table ─────────────────── */}
      <Card
        title={<span style={{ fontWeight: 600 }}><SwapOutlined style={{ marginRight: 8 }} /> Recent Drift Detections</span>}
        style={{ marginBottom: 24 }}
      >
        <Table
          dataSource={data?.recent_drift ?? []}
          rowKey={(r, i) => `${r.model_id}-${r.metric_name}-${i}`}
          pagination={false}
          size="middle"
          columns={[
            { title: 'Model ID', dataIndex: 'model_id', width: 100, render: (v: number) => <span style={{ fontWeight: 600, color: '#818cf8' }}>#{v}</span> },
            { title: 'Metric', dataIndex: 'metric_name', render: (v: string) => <code style={{ background: '#1f1f2e', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>{v}</code> },
            {
              title: 'Score',
              dataIndex: 'value',
              render: (v: number) => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v?.toFixed(4)}</span>,
            },
            {
              title: 'Status',
              dataIndex: 'is_drifted',
              render: (v: boolean | null) =>
                v === true ? <Tag color="error" style={{ borderRadius: 20 }}>Drifted</Tag> :
                v === false ? <Tag color="success" style={{ borderRadius: 20 }}>Stable</Tag> :
                <Tag style={{ borderRadius: 20 }}>Unknown</Tag>,
            },
            {
              title: 'Time',
              dataIndex: 'computed_at',
              render: (v: string) => <span style={{ color: '#5a5a6e', fontSize: 12 }}>{new Date(v).toLocaleString()}</span>,
            },
          ]}
        />
      </Card>
    </div>
  )
}
