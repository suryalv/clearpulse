import { useState } from 'react'
import { Form, Input, InputNumber, Select, Button, Table, Tag, message } from 'antd'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts'
import { SafetyOutlined, ExperimentOutlined, CheckCircleOutlined, WarningOutlined } from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

const GROUP_COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#ec4899']

export default function FairnessPage() {
  const { modelOptions } = useModelSelect()
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const handleCompute = async (values: any) => {
    setLoading(true)
    try {
      const { data } = await api.post('/fairness/compute', values)
      setResults(data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  // Build grouped bar data
  const allGroups = new Set<string>()
  results.forEach(r => Object.keys(r.group_metrics).forEach(g => allGroups.add(g)))
  const groupList = Array.from(allGroups)

  const groupedBarData = results.map(r => {
    const entry: any = { metric: r.metric_name }
    groupList.forEach(g => { entry[g] = r.group_metrics[g] ?? 0 })
    return entry
  })

  // Radar data
  const radarData = results.map(r => ({
    metric: r.metric_name,
    value: r.metric_value,
    threshold: r.threshold,
  }))

  // Summary
  const fairCount = results.filter(r => r.is_fair).length
  const unfairCount = results.filter(r => !r.is_fair).length

  return (
    <div>
      <div className="page-header">
        <h2>Fairness & Bias Detection</h2>
        <p>Analyze model fairness across protected demographic groups</p>
      </div>

      {/* ── Controls ────────────────────────── */}
      <div className="filter-bar">
        <Form layout="inline" onFinish={handleCompute} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
          </Form.Item>
          <Form.Item name="protected_attribute" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <Input placeholder="e.g. gender, race, age_group" size="large" style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="window_hours" initialValue={24} style={{ marginBottom: 0 }}>
            <InputNumber min={1} max={720} addonAfter="hours" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<ExperimentOutlined />}>
            Analyze Fairness
          </Button>
        </Form>
      </div>

      {results.length > 0 && (
        <>
          {/* ── Summary Cards ────────────────── */}
          <div className="grid-3" style={{ marginBottom: 24 }}>
            <div className="stat-card purple animate-in animate-in-1"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><SafetyOutlined /></div>
              <div className="stat-value">{results.length}</div>
              <div className="stat-label">Metrics Analyzed</div>
            </div>
            <div className="stat-card green animate-in animate-in-2"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><CheckCircleOutlined /></div>
              <div className="stat-value">{fairCount}</div>
              <div className="stat-label">Fair Metrics</div>
            </div>
            <div className="stat-card red animate-in animate-in-3"
              style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><WarningOutlined /></div>
              <div className="stat-value">{unfairCount}</div>
              <div className="stat-label">Unfair Metrics</div>
            </div>
          </div>

          {/* ── Charts ───────────────────────── */}
          <div className="grid-2" style={{ marginBottom: 24 }}>
            {/* Grouped Bar Chart */}
            <div className="chart-container animate-in animate-in-4">
              <div className="chart-title">
                <SafetyOutlined style={{ marginRight: 8, color: '#6366f1' }} />
                Group Comparison by Metric
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={groupedBarData} barSize={24}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis dataKey="metric" stroke="#5a5a6e" fontSize={12} />
                  <YAxis domain={[0, 1]} stroke="#5a5a6e" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {groupList.map((group, i) => (
                    <Bar key={group} dataKey={group} fill={GROUP_COLORS[i % GROUP_COLORS.length]} radius={[4, 4, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Fairness Gauges */}
            <div className="chart-container animate-in animate-in-5">
              <div className="chart-title">
                <SafetyOutlined style={{ marginRight: 8, color: '#ec4899' }} />
                Fairness Score Overview
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 32, padding: '20px 0', flexWrap: 'wrap' }}>
                {results.map((r, i) => {
                  const isFair = r.is_fair
                  const color = isFair ? '#10b981' : '#ef4444'
                  const pct = r.metric_name === 'disparate_impact'
                    ? Math.min(r.metric_value * 100, 100)
                    : Math.max(100 - r.metric_value * 100, 0)
                  const circumference = 2 * Math.PI * 42
                  const offset = circumference - (pct / 100) * circumference

                  return (
                    <div key={r.metric_name} style={{ textAlign: 'center' }}>
                      <svg width="110" height="110" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="#1f1f2e" strokeWidth="6" />
                        <circle
                          cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="6"
                          strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
                          transform="rotate(-90 50 50)"
                          style={{ transition: 'stroke-dashoffset 1s ease' }}
                        />
                        <text x="50" y="46" textAnchor="middle" fill="#e4e4e7" fontSize="16" fontWeight="700">
                          {r.metric_value.toFixed(3)}
                        </text>
                        <text x="50" y="62" textAnchor="middle" fill={color} fontSize="9" fontWeight="600">
                          {isFair ? 'FAIR' : 'UNFAIR'}
                        </text>
                      </svg>
                      <div style={{ fontSize: 12, color: '#8b8b9e', marginTop: 4 }}>{r.metric_name.replace(/_/g, ' ')}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* ── Detailed Table ───────────────── */}
          <div className="chart-container">
            <div className="chart-title">Detailed Fairness Results</div>
            <Table
              dataSource={results}
              rowKey="metric_name"
              pagination={false}
              size="middle"
              columns={[
                {
                  title: 'Metric',
                  dataIndex: 'metric_name',
                  render: (v: string) => <span style={{ fontWeight: 600 }}>{v.replace(/_/g, ' ')}</span>,
                },
                {
                  title: 'Value',
                  dataIndex: 'metric_value',
                  render: (v: number) => <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 14 }}>{v?.toFixed(4)}</span>,
                },
                { title: 'Threshold', dataIndex: 'threshold', render: (v: number) => <span style={{ color: '#5a5a6e' }}>{v}</span> },
                {
                  title: 'Status',
                  dataIndex: 'is_fair',
                  render: (v: boolean) => v
                    ? <span className="metric-badge success"><CheckCircleOutlined /> Fair</span>
                    : <span className="metric-badge danger"><WarningOutlined /> Unfair</span>,
                },
                {
                  title: 'Group Rates',
                  dataIndex: 'group_metrics',
                  render: (v: Record<string, number>) =>
                    Object.entries(v).map(([k, val], i) => (
                      <Tag key={k} color={GROUP_COLORS[i % GROUP_COLORS.length]} style={{ borderRadius: 20, marginBottom: 4 }}>
                        {k}: {(val as number).toFixed(4)}
                      </Tag>
                    )),
                },
              ]}
            />
          </div>
        </>
      )}
    </div>
  )
}
