import { useState } from 'react'
import { Form, InputNumber, Select, Button, message } from 'antd'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, Cell,
} from 'recharts'
import { LineChartOutlined, ExperimentOutlined, DashboardOutlined } from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

const METRIC_OPTIONS = [
  { value: 'accuracy', label: 'Accuracy' },
  { value: 'precision', label: 'Precision' },
  { value: 'recall', label: 'Recall' },
  { value: 'f1', label: 'F1 Score' },
  { value: 'auc', label: 'AUC' },
  { value: 'mse', label: 'MSE' },
  { value: 'rmse', label: 'RMSE' },
  { value: 'mae', label: 'MAE' },
  { value: 'r2', label: 'R2' },
]

const METRIC_COLORS: Record<string, string> = {
  accuracy: '#6366f1',
  precision: '#10b981',
  recall: '#f59e0b',
  f1: '#ec4899',
  auc: '#06b6d4',
  mse: '#ef4444',
  rmse: '#f97316',
  mae: '#8b5cf6',
  r2: '#14b8a6',
}

function MetricGauge({ name, value, color }: { name: string; value: number; color: string }) {
  const percentage = Math.min(value * 100, 100)
  const circumference = 2 * Math.PI * 42
  const offset = circumference - (percentage / 100) * circumference

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 16 }}>
      <svg width="110" height="110" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" fill="none" stroke="#1f1f2e" strokeWidth="6" />
        <circle
          cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="6"
          strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
        <text x="50" y="46" textAnchor="middle" fill="#e4e4e7" fontSize="18" fontWeight="700">
          {value.toFixed(2)}
        </text>
        <text x="50" y="62" textAnchor="middle" fill="#5a5a6e" fontSize="9" textTransform="uppercase">
          {name}
        </text>
      </svg>
    </div>
  )
}

export default function PerformancePage() {
  const { modelOptions } = useModelSelect()
  const [result, setResult] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const handleCompute = async (values: any) => {
    setLoading(true)
    try {
      const { data } = await api.post('/monitoring/performance/compute', values)
      setResult(data)
      const histRes = await api.get(`/monitoring/metrics/${values.model_id}?metric_type=performance&hours=${values.window_hours}`)
      setHistory(histRes.data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  const metrics = result?.metrics ?? []
  const radarData = metrics.map((m: any) => ({
    name: m.metric_name,
    value: m.metric_value,
    fullMark: 1,
  }))
  const barData = metrics.map((m: any) => ({
    name: m.metric_name,
    value: m.metric_value,
    color: METRIC_COLORS[m.metric_name] || '#6366f1',
  }))

  return (
    <div>
      <div className="page-header">
        <h2>Performance Monitoring</h2>
        <p>Track model accuracy, precision, recall and other key metrics over time</p>
      </div>

      {/* ── Controls ────────────────────────── */}
      <div className="filter-bar">
        <Form layout="inline" onFinish={handleCompute} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
          </Form.Item>
          <Form.Item name="metrics" initialValue={['accuracy', 'precision', 'recall', 'f1']} style={{ marginBottom: 0 }}>
            <Select mode="multiple" options={METRIC_OPTIONS} style={{ width: 380 }} size="large" />
          </Form.Item>
          <Form.Item name="window_hours" initialValue={24} style={{ marginBottom: 0 }}>
            <InputNumber min={1} max={720} addonAfter="hours" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<ExperimentOutlined />}>
            Compute
          </Button>
        </Form>
      </div>

      {metrics.length > 0 && (
        <>
          {/* ── Gauge Cards ──────────────────── */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(metrics.length, 4)}, 1fr)`,
            gap: 20, marginBottom: 24,
          }}>
            {metrics.map((m: any, i: number) => (
              <div key={m.metric_name} className={`chart-container animate-in animate-in-${i + 1}`} style={{ display: 'flex', justifyContent: 'center' }}>
                <MetricGauge
                  name={m.metric_name}
                  value={m.metric_value}
                  color={METRIC_COLORS[m.metric_name] || '#6366f1'}
                />
              </div>
            ))}
          </div>

          {/* ── Charts Row ───────────────────── */}
          <div className="grid-2" style={{ marginBottom: 24 }}>
            {/* Radar */}
            <div className="chart-container animate-in animate-in-5">
              <div className="chart-title">
                <DashboardOutlined style={{ marginRight: 8, color: '#6366f1' }} />
                Metric Radar
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#1f1f2e" />
                  <PolarAngleAxis dataKey="name" tick={{ fill: '#8b8b9e', fontSize: 12 }} />
                  <PolarRadiusAxis domain={[0, 1]} tick={{ fill: '#5a5a6e', fontSize: 10 }} />
                  <Radar dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} dot />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* Bar Chart */}
            <div className="chart-container animate-in animate-in-6">
              <div className="chart-title">
                <LineChartOutlined style={{ marginRight: 8, color: '#10b981' }} />
                Metric Comparison
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={barData} barSize={36}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis dataKey="name" stroke="#5a5a6e" fontSize={12} />
                  <YAxis domain={[0, 1]} stroke="#5a5a6e" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {barData.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── History Area Chart ────────────── */}
          {history.length > 0 && (
            <div className="chart-container">
              <div className="chart-title">
                <LineChartOutlined style={{ marginRight: 8, color: '#8b5cf6' }} />
                Metric History
              </div>
              <ResponsiveContainer width="100%" height={350}>
                <AreaChart data={history}>
                  <defs>
                    <linearGradient id="gradMetric" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis
                    dataKey="computed_at"
                    stroke="#5a5a6e" fontSize={11}
                    tickFormatter={(v: string) => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  />
                  <YAxis domain={[0, 1]} stroke="#5a5a6e" fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                    labelFormatter={(v: string) => new Date(v).toLocaleString()}
                  />
                  <Legend />
                  <Area
                    type="monotone" dataKey="metric_value" name="Value"
                    stroke="#6366f1" fill="url(#gradMetric)" strokeWidth={2}
                    dot={{ fill: '#6366f1', r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  )
}
