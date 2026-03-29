import { useState } from 'react'
import { Form, InputNumber, Select, Button, message, Tag } from 'antd'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  Treemap,
} from 'recharts'
import { BulbOutlined, ExperimentOutlined, ThunderboltOutlined } from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

const POSITIVE_COLOR = '#6366f1'
const NEGATIVE_COLOR = '#ef4444'
const FEATURE_COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#f97316', '#14b8a6', '#a855f7', '#ef4444']

export default function ExplainPage() {
  const { modelOptions } = useModelSelect()
  const [result, setResult] = useState<any>(null)
  const [globalResult, setGlobalResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const handleExplain = async (values: any) => {
    setLoading(true)
    try {
      const { data } = await api.post('/explain/', values)
      setResult(data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  const handleGlobal = async (values: { model_id: number }) => {
    setLoading(true)
    try {
      const { data } = await api.get(`/explain/feature-importance/${values.model_id}`)
      setGlobalResult(data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  // Waterfall-style local explanation data
  const localChartData = result
    ? Object.entries(result.feature_importances)
        .map(([name, value]) => ({ name, value: value as number, absValue: Math.abs(value as number) }))
        .sort((a, b) => b.absValue - a.absValue)
    : []

  // Global importance data
  const globalChartData = globalResult
    ? Object.entries(globalResult.feature_importances)
        .map(([name, value]) => ({ name, value: value as number }))
        .slice(0, 15)
    : []

  // Treemap data for global
  const treemapData = globalResult
    ? Object.entries(globalResult.feature_importances)
        .map(([name, value], i) => ({
          name,
          size: (value as number) * 1000,
          fill: FEATURE_COLORS[i % FEATURE_COLORS.length],
        }))
    : []

  return (
    <div>
      <div className="page-header">
        <h2>Explainability</h2>
        <p>Understand why your model makes specific predictions with feature importance analysis</p>
      </div>

      {/* ── Local Explanation ────────────────── */}
      <div className="chart-container" style={{ marginBottom: 24 }}>
        <div className="chart-title">
          <BulbOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
          Local Explanation (Single Prediction)
        </div>

        <div className="filter-bar" style={{ marginTop: 12, marginBottom: 16, background: 'transparent', border: 'none', padding: 0 }}>
          <Form layout="inline" onFinish={handleExplain} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
              <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
            </Form.Item>
            <Form.Item name="prediction_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
              <InputNumber min={1} placeholder="Prediction ID" size="large" style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="method" initialValue="shap" style={{ marginBottom: 0 }}>
              <Select size="large" style={{ width: 120 }} options={[
                { value: 'shap', label: 'SHAP' },
                { value: 'lime', label: 'LIME' },
              ]} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<BulbOutlined />}>
              Explain
            </Button>
          </Form>
        </div>

        {localChartData.length > 0 && (
          <>
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              <Tag style={{ borderRadius: 20, fontSize: 12 }}>
                Method: <strong>{result.method.toUpperCase()}</strong>
              </Tag>
              <Tag style={{ borderRadius: 20, fontSize: 12 }}>
                Prediction ID: <strong>#{result.prediction_id}</strong>
              </Tag>
            </div>
            <ResponsiveContainer width="100%" height={Math.max(localChartData.length * 44, 200)}>
              <BarChart data={localChartData} layout="vertical" barSize={22} margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" horizontal={false} />
                <XAxis type="number" stroke="#5a5a6e" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#8b8b9e" fontSize={12} width={130} />
                <Tooltip
                  contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                  formatter={(v: number) => [v.toFixed(6), 'Importance']}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {localChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.value >= 0 ? POSITIVE_COLOR : NEGATIVE_COLOR} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#5a5a6e' }}>
              <span style={{ color: POSITIVE_COLOR }}>●</span> Pushes prediction higher &nbsp;&nbsp;
              <span style={{ color: NEGATIVE_COLOR }}>●</span> Pushes prediction lower
            </div>
          </>
        )}
      </div>

      {/* ── Global Feature Importance ────────── */}
      <div className="chart-container" style={{ marginBottom: 24 }}>
        <div className="chart-title">
          <ThunderboltOutlined style={{ marginRight: 8, color: '#6366f1' }} />
          Global Feature Importance
        </div>

        <div style={{ marginTop: 12, marginBottom: 16 }}>
          <Form layout="inline" onFinish={handleGlobal} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
              <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<ExperimentOutlined />}>
              Compute
            </Button>
          </Form>
        </div>

        {globalChartData.length > 0 && (
          <div className="grid-2">
            {/* Horizontal Bar */}
            <div>
              <ResponsiveContainer width="100%" height={Math.max(globalChartData.length * 40, 200)}>
                <BarChart data={globalChartData} layout="vertical" barSize={20} margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" horizontal={false} />
                  <XAxis type="number" stroke="#5a5a6e" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="#8b8b9e" fontSize={12} width={130} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                    {globalChartData.map((_, i) => (
                      <Cell key={i} fill={FEATURE_COLORS[i % FEATURE_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Treemap */}
            <div>
              <ResponsiveContainer width="100%" height={Math.max(globalChartData.length * 40, 300)}>
                <Treemap
                  data={treemapData}
                  dataKey="size"
                  aspectRatio={4 / 3}
                  stroke="#0a0a0f"
                  content={({ x, y, width, height, name, fill }: any) => {
                    if (width < 30 || height < 20) return null
                    return (
                      <g>
                        <rect x={x} y={y} width={width} height={height} fill={fill} rx={4} opacity={0.85} />
                        {width > 50 && height > 30 && (
                          <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="middle"
                            fill="#e4e4e7" fontSize={Math.min(12, width / 6)} fontWeight={600}>
                            {name}
                          </text>
                        )}
                      </g>
                    )
                  }}
                />
              </ResponsiveContainer>
            </div>
          </div>
        )}
        {globalResult && (
          <div style={{ marginTop: 12, fontSize: 13, color: '#5a5a6e' }}>
            Based on <strong style={{ color: '#8b8b9e' }}>{globalResult.sample_size}</strong> recent predictions
          </div>
        )}
      </div>
    </div>
  )
}
