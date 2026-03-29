import { useState } from 'react'
import { Select, Button, InputNumber, Form, Tag, message, Tabs } from 'antd'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, PieChart, Pie, LineChart, Line, Legend,
} from 'recharts'
import {
  BarChartOutlined, ExperimentOutlined, ThunderboltOutlined, ClockCircleOutlined,
  WarningOutlined, HeartOutlined, RiseOutlined, FallOutlined,
} from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#8b5cf6']

export default function AnalyticsPage() {
  const { modelOptions } = useModelSelect()
  const [modelId, setModelId] = useState<number | null>(null)
  const [hours, setHours] = useState(24)
  const [latency, setLatency] = useState<any>(null)
  const [distribution, setDistribution] = useState<any>(null)
  const [timeseries, setTimeseries] = useState<any>(null)
  const [anomalies, setAnomalies] = useState<any>(null)
  const [healthTrend, setHealthTrend] = useState<any>(null)
  const [segments, setSegments] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const handleAnalyze = async () => {
    if (!modelId) return message.warning('Select a model')
    setLoading(true)
    try {
      const [lat, dist, ts, anom, health, seg] = await Promise.all([
        api.get(`/analytics/latency/${modelId}?hours=${hours}`),
        api.get(`/analytics/prediction-distribution/${modelId}?hours=${hours}`),
        api.get(`/analytics/traffic-timeseries/${modelId}?hours=${hours}`),
        api.get(`/analytics/anomalies/${modelId}?hours=${hours}`),
        api.get(`/analytics/health-trend/${modelId}?days=7`),
        api.get(`/analytics/segment-analysis/${modelId}?hours=${hours}`),
      ])
      setLatency(lat.data)
      setDistribution(dist.data)
      setTimeseries(ts.data)
      setAnomalies(anom.data)
      setHealthTrend(health.data)
      setSegments(seg.data)
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  const healthScore = anomalies?.health_score ?? 100
  const healthColor = healthScore >= 80 ? '#10b981' : healthScore >= 60 ? '#f59e0b' : '#ef4444'

  return (
    <div>
      <div className="page-header">
        <h2>Analytics</h2>
        <p>Deep traffic analysis, latency percentiles, prediction distributions, anomaly detection, and health trends</p>
      </div>

      <div className="filter-bar">
        <Select options={modelOptions} style={{ width: 220 }} placeholder="Select model" size="large" onChange={setModelId} />
        <InputNumber min={1} max={720} value={hours} onChange={(v) => setHours(v || 24)} addonAfter="hours" size="large" />
        <Button type="primary" onClick={handleAnalyze} loading={loading} size="large" icon={<ExperimentOutlined />}>
          Analyze
        </Button>
      </div>

      {latency && (
        <Tabs size="large" items={[
          {
            key: 'overview',
            label: <span><BarChartOutlined /> Overview</span>,
            children: (
              <>
                {/* Health + Anomaly Summary */}
                <div className="grid-4" style={{ marginBottom: 24 }}>
                  <div className="stat-card animate-in animate-in-1" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)', textAlign: 'center' }}>
                    <div style={{ fontSize: 48, fontWeight: 800, color: healthColor }}>{healthScore}</div>
                    <div className="stat-label">Health Score</div>
                  </div>
                  <div className="stat-card purple animate-in animate-in-2" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
                    <div className="stat-icon"><ThunderboltOutlined /></div>
                    <div className="stat-value">{distribution?.total_predictions?.toLocaleString() ?? 0}</div>
                    <div className="stat-label">Total Predictions</div>
                  </div>
                  <div className="stat-card cyan animate-in animate-in-3" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
                    <div className="stat-icon"><ClockCircleOutlined /></div>
                    <div className="stat-value">{latency?.percentiles?.p50 ?? 0}<span style={{ fontSize: 14, color: '#5a5a6e' }}>ms</span></div>
                    <div className="stat-label">Median Latency (P50)</div>
                  </div>
                  <div className="stat-card amber animate-in animate-in-4" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
                    <div className="stat-icon"><WarningOutlined /></div>
                    <div className="stat-value">{anomalies?.anomalies?.length ?? 0}</div>
                    <div className="stat-label">Anomalies Detected</div>
                  </div>
                </div>

                {/* Anomalies List */}
                {anomalies?.anomalies?.length > 0 && (
                  <div className="chart-container" style={{ marginBottom: 24 }}>
                    <div className="chart-title"><WarningOutlined style={{ marginRight: 8, color: '#ef4444' }} /> Detected Anomalies</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {anomalies.anomalies.map((a: any, i: number) => (
                        <div key={i} className="alert-timeline-item" style={{ background: a.severity === 'critical' ? 'rgba(239,68,68,0.06)' : 'rgba(245,158,11,0.06)' }}>
                          <div className={`severity-dot ${a.severity}`} />
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600 }}>{a.message}</div>
                            <code style={{ fontSize: 11, color: '#5a5a6e' }}>{a.type}</code>
                          </div>
                          <Tag color={a.severity === 'critical' ? 'red' : 'orange'} style={{ borderRadius: 20 }}>{a.severity}</Tag>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Traffic Timeseries */}
                {timeseries?.buckets?.length > 0 && (
                  <div className="chart-container" style={{ marginBottom: 24 }}>
                    <div className="chart-title"><ThunderboltOutlined style={{ marginRight: 8, color: '#6366f1' }} /> Traffic Over Time</div>
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart data={timeseries.buckets}>
                        <defs>
                          <linearGradient id="gradTraffic" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                        <XAxis dataKey="timestamp" stroke="#5a5a6e" fontSize={10}
                          tickFormatter={(v: string) => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} />
                        <YAxis stroke="#5a5a6e" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                          labelFormatter={(v: string) => new Date(v).toLocaleString()} />
                        <Legend />
                        <Area type="monotone" dataKey="count" name="Predictions" stroke="#6366f1" fill="url(#gradTraffic)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </>
            ),
          },
          {
            key: 'latency',
            label: <span><ClockCircleOutlined /> Latency</span>,
            children: latency?.percentiles ? (
              <>
                {/* Percentile Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, marginBottom: 24 }}>
                  {['p50', 'p75', 'p90', 'p95', 'p99'].map((p, i) => (
                    <div key={p} className="chart-container animate-in" style={{ textAlign: 'center', animationDelay: `${i * 0.05}s` }}>
                      <div style={{ fontSize: 28, fontWeight: 700, color: COLORS[i] }}>{latency.percentiles[p]}<span style={{ fontSize: 13, color: '#5a5a6e' }}>ms</span></div>
                      <div style={{ fontSize: 12, color: '#8b8b9e', marginTop: 4, textTransform: 'uppercase' }}>{p}</div>
                    </div>
                  ))}
                </div>

                {/* Latency Histogram */}
                {latency.histogram && (
                  <div className="chart-container">
                    <div className="chart-title"><ClockCircleOutlined style={{ marginRight: 8, color: '#06b6d4' }} /> Latency Distribution</div>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={latency.histogram} barSize={20}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                        <XAxis dataKey="bin_start" stroke="#5a5a6e" fontSize={10} tickFormatter={(v: number) => `${v.toFixed(0)}ms`} />
                        <YAxis stroke="#5a5a6e" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }}
                          formatter={(v: number) => [v, 'Count']} labelFormatter={(v: number) => `${v.toFixed(1)}ms`} />
                        <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </>
            ) : <div style={{ padding: 40, textAlign: 'center', color: '#5a5a6e' }}>No latency data</div>,
          },
          {
            key: 'distribution',
            label: <span><BarChartOutlined /> Predictions</span>,
            children: distribution ? (
              <div className="grid-2">
                {/* Class Distribution Pie */}
                {Object.keys(distribution.class_distribution || {}).length > 0 && (
                  <div className="chart-container">
                    <div className="chart-title">Class Distribution</div>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={Object.entries(distribution.class_distribution).map(([name, value]) => ({ name: `Class ${name}`, value: value as number }))}
                          cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" strokeWidth={0}>
                          {Object.keys(distribution.class_distribution).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={{ textAlign: 'center', display: 'flex', justifyContent: 'center', gap: 20 }}>
                      {Object.entries(distribution.class_rates || {}).map(([cls, rate], i) => (
                        <span key={cls} style={{ fontSize: 13 }}>
                          <span style={{ color: COLORS[i % COLORS.length] }}>●</span> Class {cls}: {((rate as number) * 100).toFixed(1)}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Probability Histogram */}
                {distribution.probability_stats?.histogram && (
                  <div className="chart-container">
                    <div className="chart-title">Prediction Score Distribution</div>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={distribution.probability_stats.histogram} barSize={16}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                        <XAxis dataKey="bin_start" stroke="#5a5a6e" fontSize={10} tickFormatter={(v: number) => v.toFixed(2)} />
                        <YAxis stroke="#5a5a6e" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                        <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            ) : null,
          },
          {
            key: 'trends',
            label: <span><HeartOutlined /> Health Trends</span>,
            children: healthTrend?.trends?.length > 0 ? (
              <div>
                {/* Trend Summary */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
                  {healthTrend.trends.map((t: any) => (
                    <div key={t.metric} className="chart-container" style={{ flex: '1 1 200px', minWidth: 200 }}>
                      <code style={{ fontSize: 11, color: '#8b8b9e' }}>{t.metric}</code>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                        <span style={{ fontSize: 24, fontWeight: 700 }}>{t.current_value.toFixed(4)}</span>
                        <span style={{
                          fontSize: 12, fontWeight: 600, padding: '2px 10px', borderRadius: 20,
                          background: t.direction === 'improving' ? 'rgba(16,185,129,0.12)' : t.direction === 'degrading' ? 'rgba(239,68,68,0.12)' : 'rgba(99,102,241,0.12)',
                          color: t.direction === 'improving' ? '#10b981' : t.direction === 'degrading' ? '#ef4444' : '#818cf8',
                        }}>
                          {t.direction === 'improving' ? <RiseOutlined /> : t.direction === 'degrading' ? <FallOutlined /> : null}
                          {' '}{t.pct_change > 0 ? '+' : ''}{t.pct_change}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Trend Lines */}
                {healthTrend.trends.filter((t: any) => t.points.length > 1).map((trend: any, i: number) => (
                  <div key={trend.metric} className="chart-container" style={{ marginBottom: 16 }}>
                    <div className="chart-title">{trend.metric}</div>
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={trend.points}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                        <XAxis dataKey="timestamp" stroke="#5a5a6e" fontSize={10}
                          tickFormatter={(v: string) => new Date(v).toLocaleDateString()} />
                        <YAxis stroke="#5a5a6e" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                        <Line type="monotone" dataKey="value" stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ))}
              </div>
            ) : <div style={{ padding: 40, textAlign: 'center', color: '#5a5a6e' }}>No trend data yet. Run drift/performance analysis first.</div>,
          },
          {
            key: 'segments',
            label: <span><BarChartOutlined /> Segments</span>,
            children: segments?.segments?.length > 0 ? (
              <div className="chart-container">
                <div className="chart-title">Traffic by Segment</div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={segments.segments} barSize={32}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" />
                    <XAxis dataKey="segment" stroke="#5a5a6e" fontSize={12} />
                    <YAxis stroke="#5a5a6e" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#16161f', border: '1px solid #1f1f2e', borderRadius: 8 }} />
                    <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <div style={{ padding: 40, textAlign: 'center', color: '#5a5a6e' }}>No segment data</div>,
          },
        ]} />
      )}
    </div>
  )
}
