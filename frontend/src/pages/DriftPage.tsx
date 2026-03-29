import { useState } from 'react'
import { Form, InputNumber, Select, Button, Table, Tag, message } from 'antd'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  ScatterChart, Scatter, ZAxis, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts'
import { SwapOutlined, ExperimentOutlined, WarningOutlined } from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

export default function DriftPage() {
  const { modelOptions } = useModelSelect()
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const handleCompute = async (values: { model_id: number; window_hours: number }) => {
    setLoading(true)
    try {
      const { data } = await api.post('/drift/compute', values)
      setResults(data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to compute drift')
    } finally {
      setLoading(false)
    }
  }

  const psiData = results.filter(r => r.drift_type === 'psi').map(r => ({
    feature: r.feature_name,
    score: r.drift_score,
    drifted: r.is_drifted,
  }))

  const ksData = results.filter(r => r.drift_type === 'ks_test').map(r => ({
    feature: r.feature_name,
    score: r.drift_score,
    drifted: r.is_drifted,
  }))

  // Radar data for feature-level overview
  const radarData = psiData.map(p => {
    const ks = ksData.find(k => k.feature === p.feature)
    return {
      feature: p.feature,
      PSI: Math.min(p.score * 5, 1), // normalize to 0-1 range for radar
      KS: ks ? Math.min(ks.score, 1) : 0,
    }
  })

  // Summary counts
  const driftedCount = results.filter(r => r.is_drifted).length
  const stableCount = results.filter(r => !r.is_drifted).length
  const totalFeatures = new Set(results.map(r => r.feature_name)).size

  return (
    <div>
      <div className="page-header">
        <h2>Drift Detection</h2>
        <p>Monitor data distribution changes between baseline and production data</p>
      </div>

      {/* ── Controls ────────────────────────── */}
      <div className="filter-bar">
        <Form layout="inline" onFinish={handleCompute} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center' }}>
          <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
          </Form.Item>
          <Form.Item name="window_hours" initialValue={24} style={{ marginBottom: 0 }}>
            <InputNumber min={1} max={720} addonBefore="Window" addonAfter="hours" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<ExperimentOutlined />}>
            Analyze Drift
          </Button>
        </Form>
      </div>

      {results.length > 0 && (
        <>
          {/* ── Summary Cards ────────────────── */}
          <div className="grid-3" style={{ marginBottom: 24 }}>
            <div className="stat-card purple animate-in animate-in-1"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><SwapOutlined /></div>
              <div className="stat-value">{totalFeatures}</div>
              <div className="stat-label">Features Analyzed</div>
            </div>
            <div className="stat-card green animate-in animate-in-2"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon" style={{ fontSize: 20 }}>✓</div>
              <div className="stat-value">{stableCount}</div>
              <div className="stat-label">Stable Tests</div>
            </div>
            <div className="stat-card red animate-in animate-in-3"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><WarningOutlined /></div>
              <div className="stat-value">{driftedCount}</div>
              <div className="stat-label">Drifted Tests</div>
            </div>
          </div>

          {/* ── Charts ───────────────────────── */}
          <div className="grid-2" style={{ marginBottom: 24 }}>
            {/* PSI Bar Chart */}
            <div className="chart-container animate-in animate-in-4">
              <div className="chart-title">
                <SwapOutlined style={{ marginRight: 8, color: '#6366f1' }} />
                PSI Scores by Feature
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={psiData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis dataKey="feature" stroke="#5a5a6e" fontSize={11} angle={-20} textAnchor="end" height={60} />
                  <YAxis stroke="#5a5a6e" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  {/* Threshold line */}
                  <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                    {psiData.map((entry, i) => (
                      <Cell key={i} fill={entry.drifted ? '#ef4444' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#5a5a6e' }}>
                Threshold: 0.2 — <span style={{ color: '#10b981' }}>●</span> Stable &nbsp; <span style={{ color: '#ef4444' }}>●</span> Drifted
              </div>
            </div>

            {/* Radar Chart */}
            {radarData.length > 0 && (
              <div className="chart-container animate-in animate-in-5">
                <div className="chart-title">
                  <ExperimentOutlined style={{ marginRight: 8, color: '#8b5cf6' }} />
                  Feature Drift Radar
                </div>
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#1f1f2e" />
                    <PolarAngleAxis dataKey="feature" tick={{ fill: '#8b8b9e', fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 1]} tick={{ fill: '#5a5a6e', fontSize: 10 }} />
                    <Radar name="PSI" dataKey="PSI" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                    <Radar name="KS" dataKey="KS" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.1} strokeWidth={2} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#8b8b9e' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* ── KS Test Bar Chart ────────────── */}
          {ksData.length > 0 && (
            <div className="chart-container animate-in animate-in-6" style={{ marginBottom: 24 }}>
              <div className="chart-title">
                <ExperimentOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
                KS Test Statistics
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={ksData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis dataKey="feature" stroke="#5a5a6e" fontSize={12} />
                  <YAxis stroke="#5a5a6e" fontSize={11} domain={[0, 1]} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                    {ksData.map((entry, i) => (
                      <Cell key={i} fill={entry.drifted ? '#f59e0b' : '#06b6d4'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Detailed Table ───────────────── */}
          <div className="chart-container">
            <div className="chart-title">Detailed Results</div>
            <Table
              dataSource={results}
              rowKey={(r, i) => `${r.feature_name}-${r.drift_type}-${i}`}
              pagination={false}
              size="middle"
              columns={[
                {
                  title: 'Feature',
                  dataIndex: 'feature_name',
                  render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
                },
                {
                  title: 'Test',
                  dataIndex: 'drift_type',
                  render: (v: string) => (
                    <code style={{ background: '#1f1f2e', padding: '2px 10px', borderRadius: 4, fontSize: 12 }}>{v}</code>
                  ),
                },
                {
                  title: 'Score',
                  dataIndex: 'drift_score',
                  render: (v: number) => <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 14 }}>{v?.toFixed(6)}</span>,
                },
                { title: 'Threshold', dataIndex: 'threshold', render: (v: number) => <span style={{ color: '#5a5a6e' }}>{v}</span> },
                {
                  title: 'Status',
                  dataIndex: 'is_drifted',
                  render: (v: boolean) => v
                    ? <span className="metric-badge danger">Drifted</span>
                    : <span className="metric-badge success">Stable</span>,
                },
              ]}
            />
          </div>
        </>
      )}
    </div>
  )
}
