import { useEffect, useState } from 'react'
import { Button, Modal, Switch, Tag, Empty, message, Tabs } from 'antd'
import {
  PlusOutlined, AlertOutlined, CheckCircleOutlined, ClockCircleOutlined,
  ThunderboltOutlined, DeleteOutlined,
} from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

// ── Rule templates — what users actually want to monitor ──
const RULE_TEMPLATES = [
  {
    category: 'Response Time',
    icon: '⚡',
    color: '#06b6d4',
    rules: [
      { name: 'Slow response', description: 'Alert when response takes too long', metric_type: 'latency', metric_name: 'latency_ms', condition: 'gt', threshold: 500, unit: 'ms' },
      { name: 'Very slow response', description: 'Critical alert for very slow responses', metric_type: 'latency', metric_name: 'latency_ms', condition: 'gt', threshold: 2000, unit: 'ms' },
    ],
  },
  {
    category: 'Response Quality',
    icon: '📊',
    color: '#6366f1',
    rules: [
      { name: 'Low confidence response', description: 'AI is not confident in its answer', metric_type: 'response_quality', metric_name: 'confidence', condition: 'lt', threshold: 0.7, unit: '' },
      { name: 'Very low confidence', description: 'AI is guessing — likely bad answer', metric_type: 'response_quality', metric_name: 'confidence', condition: 'lt', threshold: 0.5, unit: '' },
    ],
  },
  {
    category: 'Output Values',
    icon: '📋',
    color: '#10b981',
    rules: [
      { name: 'Too many sources retrieved', description: 'RAG is pulling too many documents', metric_type: 'output_field', metric_name: 'sources', condition: 'gt', threshold: 10, unit: 'docs' },
      { name: 'Zero sources retrieved', description: 'RAG found nothing — empty context', metric_type: 'output_field', metric_name: 'sources', condition: 'lt', threshold: 1, unit: 'docs' },
    ],
  },
  {
    category: 'Input Monitoring',
    icon: '📥',
    color: '#f59e0b',
    rules: [
      { name: 'Very long input', description: 'User query is unusually long', metric_type: 'input_field', metric_name: 'query_length', condition: 'gt', threshold: 500, unit: 'chars' },
      { name: 'Empty input', description: 'User sent a very short or empty query', metric_type: 'input_field', metric_name: 'query_length', condition: 'lt', threshold: 3, unit: 'chars' },
    ],
  },
]

const CONDITION_LABELS: Record<string, string> = { gt: 'is above', lt: 'is below', gte: 'is at or above', lte: 'is at or below', eq: 'equals' }
const CONDITION_SYMBOLS: Record<string, string> = { gt: '>', lt: '<', gte: '≥', lte: '≤', eq: '=' }

export default function RulesPage() {
  const { modelOptions } = useModelSelect()
  const [rules, setRules] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [templateModal, setTemplateModal] = useState(false)
  const [customModal, setCustomModal] = useState(false)
  const [selectedApp, setSelectedApp] = useState<number>(1)

  // Custom rule form state
  const [customName, setCustomName] = useState('')
  const [customType, setCustomType] = useState('latency')
  const [customField, setCustomField] = useState('latency_ms')
  const [customCondition, setCustomCondition] = useState('gt')
  const [customThreshold, setCustomThreshold] = useState(500)

  const fetchData = () => {
    Promise.all([
      api.get('/alerts/rules'),
      api.get('/alerts/events?limit=50'),
    ]).then(([r, e]) => {
      setRules(r.data)
      setEvents(e.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }

  useEffect(fetchData, [])

  const createRule = async (rule: any) => {
    try {
      await api.post('/alerts/rules', {
        model_id: selectedApp,
        name: rule.name,
        description: rule.description || '',
        metric_type: rule.metric_type,
        metric_name: rule.metric_name,
        condition: rule.condition,
        threshold: rule.threshold,
        cooldown_minutes: 5,
      })
      message.success(`Rule "${rule.name}" created`)
      fetchData()
    } catch {
      message.error('Failed to create rule')
    }
  }

  const toggleRule = async (id: number) => {
    await api.patch(`/alerts/rules/${id}/toggle`)
    fetchData()
  }

  const deleteRule = async (id: number) => {
    await api.delete(`/alerts/rules/${id}`)
    message.success('Rule deleted')
    fetchData()
  }

  const ackEvent = async (id: number) => {
    await api.patch(`/alerts/events/${id}/acknowledge`)
    fetchData()
  }

  const unacked = events.filter(e => !e.acknowledged)
  const acked = events.filter(e => e.acknowledged)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>Rules</h2>
          <p>Set up monitoring rules. When a condition is met, an alert fires automatically.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Button size="large" onClick={() => setTemplateModal(true)} icon={<ThunderboltOutlined />}
            style={{ height: 44 }}>
            Quick Setup
          </Button>
          <Button type="primary" size="large" onClick={() => setCustomModal(true)} icon={<PlusOutlined />}
            style={{ height: 44, paddingInline: 24 }}>
            Custom Rule
          </Button>
        </div>
      </div>

      {/* ── Summary Cards ──────────────────── */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="stat-card purple animate-in animate-in-1" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-value">{rules.length}</div>
          <div className="stat-label">Total Rules</div>
        </div>
        <div className="stat-card green animate-in animate-in-2" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-value">{rules.filter(r => r.is_active).length}</div>
          <div className="stat-label">Active</div>
        </div>
        <div className="stat-card red animate-in animate-in-3" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-value">{unacked.length}</div>
          <div className="stat-label">Triggered (Pending)</div>
        </div>
        <div className="stat-card cyan animate-in animate-in-4" style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-value">{events.length}</div>
          <div className="stat-label">Total Events</div>
        </div>
      </div>

      {/* ── Active Rules ───────────────────── */}
      <div className="chart-container" style={{ marginBottom: 24 }}>
        <div className="chart-title">Active Rules</div>
        {rules.length === 0 ? (
          <Empty description="No rules yet. Click 'Quick Setup' to get started." style={{ padding: 40 }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {rules.map(rule => (
              <div key={rule.id} style={{
                display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px',
                borderRadius: 12, border: '1px solid var(--border-color)',
                background: rule.is_active ? 'rgba(99, 102, 241, 0.03)' : 'transparent',
              }}>
                <Switch checked={rule.is_active} onChange={() => toggleRule(rule.id)} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{rule.name}</div>
                  <div style={{ fontSize: 13, color: '#5a5a6e', marginTop: 2 }}>
                    When <code style={{ fontSize: 12 }}>{rule.metric_name}</code> {CONDITION_LABELS[rule.condition] || rule.condition} <strong style={{ color: '#f59e0b' }}>{rule.threshold}</strong>
                  </div>
                </div>
                <Tag style={{ borderRadius: 20, fontSize: 11 }}>{rule.metric_type}</Tag>
                <code style={{
                  background: '#1f1f2e', padding: '6px 14px', borderRadius: 8,
                  fontSize: 14, fontWeight: 700, color: '#f59e0b',
                }}>
                  {CONDITION_SYMBOLS[rule.condition] || rule.condition} {rule.threshold}
                </code>
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => deleteRule(rule.id)} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Triggered Alerts ───────────────── */}
      <div className="chart-container">
        <div className="chart-title"><AlertOutlined style={{ marginRight: 8, color: '#ef4444' }} /> Triggered Alerts</div>
        <Tabs defaultActiveKey="pending" style={{ marginTop: 8 }} items={[
          {
            key: 'pending',
            label: <span>Pending ({unacked.length})</span>,
            children: unacked.length === 0 ? (
              <Empty description="No pending alerts" style={{ padding: 40 }} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {unacked.map(event => (
                  <div key={event.id} className="alert-timeline-item"
                    style={{ background: event.severity === 'critical' ? 'rgba(239,68,68,0.06)' : 'rgba(245,158,11,0.06)' }}>
                    <div className={`severity-dot ${event.severity}`} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{event.message}</div>
                      <div style={{ display: 'flex', gap: 12, marginTop: 6, alignItems: 'center' }}>
                        <span style={{ fontSize: 12, color: '#5a5a6e' }}>
                          <ClockCircleOutlined style={{ marginRight: 4 }} />
                          {new Date(event.triggered_at).toLocaleString()}
                        </span>
                        <Tag color={event.severity === 'critical' ? 'red' : 'orange'} style={{ borderRadius: 20, fontSize: 11 }}>
                          {event.severity}
                        </Tag>
                        <span style={{ fontSize: 12, color: '#8b8b9e' }}>
                          Value: <strong>{event.metric_value?.toFixed(2)}</strong> (threshold: {event.threshold})
                        </span>
                      </div>
                    </div>
                    <Button type="primary" size="small" icon={<CheckCircleOutlined />}
                      onClick={() => ackEvent(event.id)}>
                      Resolve
                    </Button>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'resolved',
            label: <span>Resolved ({acked.length})</span>,
            children: acked.length === 0 ? (
              <Empty description="No resolved alerts" style={{ padding: 40 }} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {acked.map(event => (
                  <div key={event.id} className="alert-timeline-item" style={{ opacity: 0.5 }}>
                    <div className={`severity-dot ${event.severity}`} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14 }}>{event.message}</div>
                      <div style={{ fontSize: 12, color: '#5a5a6e', marginTop: 4 }}>
                        {new Date(event.triggered_at).toLocaleString()}
                      </div>
                    </div>
                    <Tag color="green" style={{ borderRadius: 20 }}>Resolved</Tag>
                  </div>
                ))}
              </div>
            ),
          },
        ]} />
      </div>

      {/* ── Quick Setup Modal (Templates) ──── */}
      <Modal
        title={<span style={{ fontWeight: 700, fontSize: 18 }}>Quick Setup — Choose Rules to Enable</span>}
        open={templateModal}
        onCancel={() => setTemplateModal(false)}
        footer={null}
        width={640}
      >
        <p style={{ color: '#8b8b9e', fontSize: 13, marginBottom: 20 }}>
          Click any rule to add it. Rules check every incoming request and fire alerts instantly.
        </p>

        {/* App selector */}
        <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#8b8b9e', fontSize: 13 }}>Application:</span>
          <select
            value={selectedApp}
            onChange={e => setSelectedApp(Number(e.target.value))}
            style={{
              background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8,
              padding: '6px 12px', color: '#e4e4e7', fontSize: 13,
            }}
          >
            {modelOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {RULE_TEMPLATES.map(category => (
          <div key={category.category} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: category.color, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{category.icon}</span> {category.category}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {category.rules.map(rule => (
                <div key={rule.name} style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px',
                  borderRadius: 10, border: '1px solid var(--border-color)', cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                  onClick={() => { createRule(rule); }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = category.color + '60'; (e.currentTarget as HTMLElement).style.background = category.color + '08'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = ''; (e.currentTarget as HTMLElement).style.background = ''; }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{rule.name}</div>
                    <div style={{ fontSize: 12, color: '#5a5a6e', marginTop: 2 }}>{rule.description}</div>
                  </div>
                  <code style={{
                    background: '#1f1f2e', padding: '4px 12px', borderRadius: 6,
                    fontSize: 12, color: category.color, fontWeight: 600, whiteSpace: 'nowrap',
                  }}>
                    {CONDITION_SYMBOLS[rule.condition]} {rule.threshold}{rule.unit ? ` ${rule.unit}` : ''}
                  </code>
                  <PlusOutlined style={{ color: '#5a5a6e' }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </Modal>

      {/* ── Custom Rule Modal ──────────────── */}
      <Modal
        title={<span style={{ fontWeight: 700, fontSize: 18 }}>Create Custom Rule</span>}
        open={customModal}
        onCancel={() => setCustomModal(false)}
        onOk={() => {
          createRule({ name: customName, metric_type: customType, metric_name: customField, condition: customCondition, threshold: customThreshold })
          setCustomModal(false)
        }}
        okText="Create Rule"
        width={520}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
          {/* App */}
          <div>
            <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>Application</label>
            <select value={selectedApp} onChange={e => setSelectedApp(Number(e.target.value))}
              style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }}>
              {modelOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          {/* Name */}
          <div>
            <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>Rule Name</label>
            <input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="e.g. Slow API response"
              style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }} />
          </div>

          {/* What to check */}
          <div>
            <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>What to check</label>
            <select value={customType} onChange={e => { setCustomType(e.target.value); setCustomField(e.target.value === 'latency' ? 'latency_ms' : 'confidence') }}
              style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }}>
              <option value="latency">Response Time (latency)</option>
              <option value="response_quality">Response Confidence / Score</option>
              <option value="output_field">Output Field (custom)</option>
              <option value="input_field">Input Field (custom)</option>
            </select>
          </div>

          {/* Field name (for custom types) */}
          {(customType === 'output_field' || customType === 'input_field') && (
            <div>
              <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>Field Name</label>
              <input value={customField} onChange={e => setCustomField(e.target.value)} placeholder="e.g. sources, query_length, score"
                style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }} />
            </div>
          )}

          {/* Condition + Threshold */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>Condition</label>
              <select value={customCondition} onChange={e => setCustomCondition(e.target.value)}
                style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }}>
                <option value="gt">Is above (&gt;)</option>
                <option value="lt">Is below (&lt;)</option>
                <option value="gte">Is at or above (≥)</option>
                <option value="lte">Is at or below (≤)</option>
                <option value="eq">Equals (=)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, color: '#8b8b9e', display: 'block', marginBottom: 6 }}>Threshold</label>
              <input type="number" value={customThreshold} onChange={e => setCustomThreshold(Number(e.target.value))} step="0.1"
                style={{ width: '100%', background: '#0d0d14', border: '1px solid #1f1f2e', borderRadius: 8, padding: '10px 14px', color: '#e4e4e7', fontSize: 14 }} />
            </div>
          </div>

          {/* Preview */}
          <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: '#5a5a6e', marginBottom: 4 }}>Rule preview:</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              Alert when <code>{customField}</code> {CONDITION_LABELS[customCondition]} <span style={{ color: '#f59e0b' }}>{customThreshold}</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
