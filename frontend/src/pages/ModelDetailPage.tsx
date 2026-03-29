import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Tag, Spin, Descriptions } from 'antd'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, Cell,
} from 'recharts'
import {
  ThunderboltOutlined, ClockCircleOutlined, AlertOutlined,
  LineChartOutlined, SwapOutlined, SafetyOutlined,
} from '@ant-design/icons'
import api from '../utils/api'

export default function ModelDetailPage() {
  const { id } = useParams()
  const [model, setModel] = useState<any>(null)
  const [summary, setSummary] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get(`/models/${id}`),
      api.get(`/dashboard/model-summary/${id}?hours=168`),
    ]).then(([modelRes, summaryRes]) => {
      setModel(modelRes.data)
      setSummary(summaryRes.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [id])

  if (loading) return <Spin size="large" style={{ display: 'flex', justifyContent: 'center', marginTop: 120 }} />

  const perfData = summary?.performance?.map((m: any) => ({
    name: m.name,
    value: m.value,
    fullMark: 1,
  })) ?? []

  const driftData = summary?.drift?.map((m: any) => ({
    feature: m.name?.replace('psi_', '').replace('ks_test_', ''),
    score: m.value,
    drifted: m.value > 0.2,
  })) ?? []

  const statCards = [
    { label: 'Predictions (7d)', value: summary?.traffic?.total_predictions ?? 0, icon: <ThunderboltOutlined />, color: 'purple' },
    { label: 'Avg Latency', value: `${summary?.traffic?.avg_latency_ms?.toFixed(1) ?? 0}ms`, icon: <ClockCircleOutlined />, color: 'cyan' },
    { label: 'Recent Alerts', value: summary?.recent_alerts?.length ?? 0, icon: <AlertOutlined />, color: (summary?.recent_alerts?.length ?? 0) > 0 ? 'red' : 'green' },
  ]

  return (
    <div>
      {/* ── Header ──────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16,
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(139, 92, 246, 0.1))',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, color: '#818cf8',
        }}>
          <LineChartOutlined />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h2 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>{model?.name}</h2>
            <Tag color="#6366f1" style={{ borderRadius: 20 }}>v{model?.version}</Tag>
            <Tag color={model?.model_type === 'classification' ? 'blue' : 'green'} style={{ borderRadius: 20 }}>
              {model?.model_type}
            </Tag>
          </div>
          <p style={{ color: '#5a5a6e', margin: 0, marginTop: 4 }}>{model?.description || `${model?.framework || 'ML'} model`}</p>
        </div>
      </div>

      {/* ── Model Info ──────────────────────── */}
      <div className="chart-container" style={{ marginBottom: 24 }}>
        <Descriptions size="small" column={4} colon={false}>
          <Descriptions.Item label={<span style={{ color: '#5a5a6e' }}>Framework</span>}>
            <span style={{ fontWeight: 600 }}>{model?.framework ?? 'N/A'}</span>
          </Descriptions.Item>
          <Descriptions.Item label={<span style={{ color: '#5a5a6e' }}>Target</span>}>
            <span style={{ fontWeight: 600 }}>{model?.target_column ?? 'N/A'}</span>
          </Descriptions.Item>
          <Descriptions.Item label={<span style={{ color: '#5a5a6e' }}>Features</span>}>
            <span style={{ fontWeight: 600 }}>{model?.input_schema?.features?.length ?? 0}</span>
          </Descriptions.Item>
          <Descriptions.Item label={<span style={{ color: '#5a5a6e' }}>Protected</span>}>
            {model?.protected_attributes?.map((a: string) => <Tag key={a} style={{ borderRadius: 20 }}>{a}</Tag>) ?? 'None'}
          </Descriptions.Item>
        </Descriptions>
      </div>

      {/* ── Stat Cards ──────────────────────── */}
      <div className="grid-3" style={{ marginBottom: 24 }}>
        {statCards.map((s, i) => (
          <div key={s.label} className={`stat-card ${s.color} animate-in animate-in-${i + 1}`}
            style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Charts ──────────────────────────── */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Performance Radar */}
        {perfData.length > 0 && (
          <div className="chart-container animate-in animate-in-4">
            <div className="chart-title">
              <LineChartOutlined style={{ marginRight: 8, color: '#6366f1' }} />
              Performance Metrics
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <RadarChart data={perfData}>
                <PolarGrid stroke="#1f1f2e" />
                <PolarAngleAxis dataKey="name" tick={{ fill: '#8b8b9e', fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 1]} tick={{ fill: '#5a5a6e', fontSize: 10 }} />
                <Radar dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Drift Scores Bar */}
        {driftData.length > 0 && (
          <div className="chart-container animate-in animate-in-5">
            <div className="chart-title">
              <SwapOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
              Drift Scores by Feature
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={driftData} layout="vertical" barSize={20}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                <XAxis type="number" stroke="#5a5a6e" fontSize={11} />
                <YAxis type="category" dataKey="feature" stroke="#5a5a6e" fontSize={12} width={100} />
                <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {driftData.map((d: any, i: number) => (
                    <Cell key={i} fill={d.drifted ? '#ef4444' : '#10b981'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Fairness Summary ────────────────── */}
      {summary?.fairness?.length > 0 && (
        <div className="chart-container animate-in animate-in-6">
          <div className="chart-title">
            <SafetyOutlined style={{ marginRight: 8, color: '#ec4899' }} />
            Fairness Metrics
          </div>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', padding: '8px 0' }}>
            {summary.fairness.map((m: any) => (
              <div key={m.name} className="gauge-container">
                <div className="gauge-value" style={{ color: m.value > 0.8 ? '#10b981' : m.value > 0.5 ? '#f59e0b' : '#ef4444' }}>
                  {m.value?.toFixed(3)}
                </div>
                <div className="gauge-label">{m.name}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent Alerts ───────────────────── */}
      {summary?.recent_alerts?.length > 0 && (
        <div className="chart-container" style={{ marginTop: 24 }}>
          <div className="chart-title">
            <AlertOutlined style={{ marginRight: 8, color: '#ef4444' }} />
            Recent Alerts
          </div>
          {summary.recent_alerts.map((a: any, i: number) => (
            <div key={i} className="alert-timeline-item">
              <div className={`severity-dot ${a.severity}`} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{a.message}</div>
                <div style={{ fontSize: 12, color: '#5a5a6e', marginTop: 4 }}>{new Date(a.triggered_at).toLocaleString()}</div>
              </div>
              <Tag color={a.severity === 'critical' ? 'red' : 'orange'} style={{ borderRadius: 20, alignSelf: 'center' }}>
                {a.severity}
              </Tag>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
