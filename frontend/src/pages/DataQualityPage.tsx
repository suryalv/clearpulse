import { useState } from 'react'
import { Select, Button, InputNumber, Form, Table, Tag, message, Progress } from 'antd'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
} from 'recharts'
import { DatabaseOutlined, ExperimentOutlined, CheckCircleOutlined, WarningOutlined, CloseCircleOutlined } from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

const SEVERITY_COLORS: Record<string, string> = { critical: '#ef4444', warning: '#f59e0b', info: '#06b6d4' }

export default function DataQualityPage() {
  const { modelOptions } = useModelSelect()
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const handleAnalyze = async (values: any) => {
    setLoading(true)
    try {
      const { data } = await api.get(`/data-quality/report/${values.model_id}?hours=${values.hours || 24}`)
      setReport(data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  const features = report ? Object.entries(report.features).map(([name, stats]: [string, any]) => ({
    key: name, name, ...stats,
  })) : []

  const completenessData = features.map(f => ({
    feature: f.name,
    completeness: f.completeness,
    nullRate: f.null_rate,
  }))

  const qualityScore = report?.quality_score ?? 0
  const scoreColor = qualityScore >= 80 ? '#10b981' : qualityScore >= 60 ? '#f59e0b' : '#ef4444'

  return (
    <div>
      <div className="page-header">
        <h2>Data Quality</h2>
        <p>Monitor data integrity, null rates, type mismatches, outliers, and schema compliance</p>
      </div>

      <div className="filter-bar">
        <Form layout="inline" onFinish={handleAnalyze} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Form.Item name="model_id" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" />
          </Form.Item>
          <Form.Item name="hours" initialValue={24} style={{ marginBottom: 0 }}>
            <InputNumber min={1} max={720} addonAfter="hours" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} size="large" icon={<ExperimentOutlined />}>
            Analyze Quality
          </Button>
        </Form>
      </div>

      {report && (
        <>
          {/* Summary */}
          <div className="grid-4" style={{ marginBottom: 24 }}>
            <div className="stat-card animate-in animate-in-1" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)', textAlign: 'center' }}>
              <div style={{ marginBottom: 8 }}>
                <Progress type="circle" percent={qualityScore} strokeColor={scoreColor} size={90}
                  format={(pct) => <span style={{ color: scoreColor, fontWeight: 700, fontSize: 20 }}>{pct}</span>} />
              </div>
              <div className="stat-label">Quality Score</div>
            </div>
            <div className="stat-card purple animate-in animate-in-2" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><DatabaseOutlined /></div>
              <div className="stat-value">{report.total_rows.toLocaleString()}</div>
              <div className="stat-label">Rows Analyzed</div>
            </div>
            <div className="stat-card amber animate-in animate-in-3" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><WarningOutlined /></div>
              <div className="stat-value">{report.issues.length}</div>
              <div className="stat-label">Issues Found</div>
            </div>
            <div className="stat-card green animate-in animate-in-4" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div className="stat-icon"><CheckCircleOutlined /></div>
              <div className="stat-value">{Object.keys(report.features).length}</div>
              <div className="stat-label">Features Tracked</div>
            </div>
          </div>

          {/* Issues + Completeness Chart */}
          <div className="grid-2" style={{ marginBottom: 24 }}>
            {/* Issues */}
            <div className="chart-container animate-in animate-in-5">
              <div className="chart-title"><WarningOutlined style={{ marginRight: 8, color: '#f59e0b' }} /> Issues Detected</div>
              {report.issues.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#10b981' }}>
                  <CheckCircleOutlined style={{ fontSize: 36, marginBottom: 8 }} />
                  <div>No issues found</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {report.issues.map((issue: any, i: number) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
                      borderRadius: 10, border: `1px solid ${SEVERITY_COLORS[issue.severity]}30`,
                      background: `${SEVERITY_COLORS[issue.severity]}08`,
                    }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: SEVERITY_COLORS[issue.severity], flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <code style={{ color: '#818cf8', fontSize: 12 }}>{issue.feature}</code>
                        <div style={{ fontSize: 13, marginTop: 2 }}>{issue.message}</div>
                      </div>
                      <Tag color={issue.severity === 'critical' ? 'red' : issue.severity === 'warning' ? 'orange' : 'cyan'}
                        style={{ borderRadius: 20 }}>{issue.severity}</Tag>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completeness Chart */}
            <div className="chart-container animate-in animate-in-6">
              <div className="chart-title"><DatabaseOutlined style={{ marginRight: 8, color: '#6366f1' }} /> Feature Completeness</div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={completenessData} layout="vertical" barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                  <XAxis type="number" domain={[0, 100]} stroke="#5a5a6e" fontSize={11} />
                  <YAxis type="category" dataKey="feature" stroke="#8b8b9e" fontSize={12} width={120} />
                  <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                  <Bar dataKey="completeness" radius={[0, 6, 6, 0]}>
                    {completenessData.map((entry, i) => (
                      <Cell key={i} fill={entry.completeness >= 95 ? '#10b981' : entry.completeness >= 80 ? '#f59e0b' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Feature Detail Table */}
          <div className="chart-container">
            <div className="chart-title">Feature Details</div>
            <Table
              dataSource={features}
              rowKey="name"
              pagination={false}
              size="middle"
              scroll={{ x: true }}
              columns={[
                { title: 'Feature', dataIndex: 'name', render: (v: string) => <strong>{v}</strong>, fixed: 'left', width: 140 },
                { title: 'Type', dataIndex: 'expected_type', render: (v: string) => <Tag style={{ borderRadius: 20 }}>{v}</Tag>, width: 100 },
                { title: 'Complete', dataIndex: 'completeness', render: (v: number) => (
                  <span style={{ color: v >= 95 ? '#10b981' : v >= 80 ? '#f59e0b' : '#ef4444', fontWeight: 600 }}>{v}%</span>
                ), width: 90 },
                { title: 'Nulls', dataIndex: 'null_rate', render: (v: number) => <span style={{ fontFamily: 'monospace' }}>{v}%</span>, width: 80 },
                { title: 'Type Errors', dataIndex: 'type_errors', width: 100 },
                { title: 'Mean', dataIndex: 'mean', render: (v: number) => v != null ? v.toFixed(2) : '—', width: 90 },
                { title: 'Std', dataIndex: 'std', render: (v: number) => v != null ? v.toFixed(2) : '—', width: 90 },
                { title: 'Min', dataIndex: 'min', render: (v: number) => v != null ? v.toFixed(2) : '—', width: 90 },
                { title: 'Max', dataIndex: 'max', render: (v: number) => v != null ? v.toFixed(2) : '—', width: 90 },
                { title: 'Outliers', dataIndex: 'outlier_count', render: (v: number, r: any) => v != null ? (
                  <span style={{ color: v > 0 ? '#f59e0b' : '#10b981' }}>{v} ({r.outlier_rate}%)</span>
                ) : '—', width: 110 },
              ]}
            />
          </div>
        </>
      )}
    </div>
  )
}
