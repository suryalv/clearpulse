import { useEffect, useState } from 'react'
import { Button, Modal, Form, Input, InputNumber, Select, Tag, message, Switch, Empty, Tabs } from 'antd'
import {
  PlusOutlined, AlertOutlined, CheckCircleOutlined, ClockCircleOutlined,
  BellOutlined, SettingOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import api from '../utils/api'
import { useModelSelect } from '../hooks/useModelSelect'

export default function AlertsPage() {
  const { modelOptions } = useModelSelect()
  const [rules, setRules] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()

  const fetchData = () => {
    Promise.all([
      api.get('/alerts/rules'),
      api.get('/alerts/events'),
    ]).then(([rulesRes, eventsRes]) => {
      setRules(rulesRes.data)
      setEvents(eventsRes.data)
      setLoading(false)
    })
  }

  useEffect(fetchData, [])

  const handleCreate = async (values: any) => {
    try {
      await api.post('/alerts/rules', values)
      message.success('Alert rule created')
      setModalOpen(false)
      form.resetFields()
      fetchData()
    } catch {
      message.error('Failed')
    }
  }

  const handleToggle = async (ruleId: number) => {
    await api.patch(`/alerts/rules/${ruleId}/toggle`)
    fetchData()
  }

  const handleAck = async (eventId: number) => {
    await api.patch(`/alerts/events/${eventId}/acknowledge`)
    fetchData()
  }

  const unacked = events.filter(e => !e.acknowledged)
  const acked = events.filter(e => e.acknowledged)

  const severityConfig: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
    critical: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', icon: <ThunderboltOutlined /> },
    warning: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)', icon: <AlertOutlined /> },
    info: { color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.1)', icon: <BellOutlined /> },
  }

  const conditionLabels: Record<string, string> = { gt: '>', lt: '<', gte: '>=', lte: '<=', eq: '=' }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>Alerts</h2>
          <p>Configure alert rules and monitor triggered events</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => setModalOpen(true)}
          style={{ height: 44, paddingInline: 24 }}>
          Create Rule
        </Button>
      </div>

      {/* ── Summary Cards ────────────────────── */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="stat-card purple animate-in animate-in-1"
          style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-icon"><SettingOutlined /></div>
          <div className="stat-value">{rules.length}</div>
          <div className="stat-label">Alert Rules</div>
        </div>
        <div className="stat-card green animate-in animate-in-2"
          style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-icon"><CheckCircleOutlined /></div>
          <div className="stat-value">{rules.filter(r => r.is_active).length}</div>
          <div className="stat-label">Active Rules</div>
        </div>
        <div className="stat-card red animate-in animate-in-3"
          style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-icon"><AlertOutlined /></div>
          <div className="stat-value">{unacked.length}</div>
          <div className="stat-label">Pending Alerts</div>
        </div>
        <div className="stat-card cyan animate-in animate-in-4"
          style={{ background: 'var(--bg-card)', padding: 24, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <div className="stat-icon"><BellOutlined /></div>
          <div className="stat-value">{events.length}</div>
          <div className="stat-label">Total Events</div>
        </div>
      </div>

      {/* ── Alert Rules ──────────────────────── */}
      <div className="chart-container" style={{ marginBottom: 24 }}>
        <div className="chart-title">
          <SettingOutlined style={{ marginRight: 8, color: '#6366f1' }} />
          Alert Rules
        </div>
        {rules.length === 0 ? (
          <Empty description="No alert rules configured" style={{ padding: 40 }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
            {rules.map(rule => (
              <div key={rule.id} style={{
                display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px',
                borderRadius: 12, border: '1px solid var(--border-color)',
                background: rule.is_active ? 'rgba(99, 102, 241, 0.03)' : 'transparent',
                transition: 'all 0.2s ease',
              }}>
                <Switch checked={rule.is_active} onChange={() => handleToggle(rule.id)} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{rule.name}</div>
                  <div style={{ fontSize: 12, color: '#5a5a6e', marginTop: 2 }}>
                    Model #{rule.model_id} &middot; {rule.metric_type} / {rule.metric_name} {conditionLabels[rule.condition] || rule.condition} {rule.threshold}
                  </div>
                </div>
                <Tag style={{ borderRadius: 20 }}>{rule.metric_type}</Tag>
                <code style={{ background: '#1f1f2e', padding: '4px 12px', borderRadius: 6, fontSize: 13, fontWeight: 600, color: '#f59e0b' }}>
                  {conditionLabels[rule.condition] || rule.condition} {rule.threshold}
                </code>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Alert Events (Timeline) ──────────── */}
      <div className="chart-container">
        <div className="chart-title">
          <AlertOutlined style={{ marginRight: 8, color: '#ef4444' }} />
          Alert Events
        </div>
        <Tabs
          defaultActiveKey="pending"
          style={{ marginTop: 8 }}
          items={[
            {
              key: 'pending',
              label: <span><AlertOutlined /> Pending ({unacked.length})</span>,
              children: unacked.length === 0 ? (
                <Empty description="No pending alerts" style={{ padding: 40 }} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {unacked.map(event => {
                    const cfg = severityConfig[event.severity] || severityConfig.info
                    return (
                      <div key={event.id} className="alert-timeline-item" style={{ background: cfg.bg }}>
                        <div className={`severity-dot ${event.severity}`} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.5 }}>{event.message}</div>
                          <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'center' }}>
                            <span style={{ fontSize: 12, color: '#5a5a6e' }}>
                              <ClockCircleOutlined style={{ marginRight: 4 }} />
                              {new Date(event.triggered_at).toLocaleString()}
                            </span>
                            <Tag color={event.severity === 'critical' ? 'red' : event.severity === 'warning' ? 'orange' : 'cyan'}
                              style={{ borderRadius: 20, fontSize: 11 }}>
                              {event.severity}
                            </Tag>
                            <span style={{ fontSize: 12, color: '#8b8b9e' }}>
                              Value: <strong>{event.metric_value?.toFixed(4)}</strong>
                            </span>
                          </div>
                        </div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          onClick={() => handleAck(event.id)}
                          style={{ alignSelf: 'center' }}
                        >
                          Acknowledge
                        </Button>
                      </div>
                    )
                  })}
                </div>
              ),
            },
            {
              key: 'acknowledged',
              label: <span><CheckCircleOutlined /> Acknowledged ({acked.length})</span>,
              children: acked.length === 0 ? (
                <Empty description="No acknowledged alerts" style={{ padding: 40 }} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {acked.map(event => (
                    <div key={event.id} className="alert-timeline-item" style={{ opacity: 0.6 }}>
                      <div className={`severity-dot ${event.severity}`} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 500, fontSize: 14 }}>{event.message}</div>
                        <div style={{ fontSize: 12, color: '#5a5a6e', marginTop: 4 }}>
                          <ClockCircleOutlined style={{ marginRight: 4 }} />
                          {new Date(event.triggered_at).toLocaleString()}
                        </div>
                      </div>
                      <Tag color="green" style={{ borderRadius: 20, alignSelf: 'center' }}>
                        <CheckCircleOutlined /> Resolved
                      </Tag>
                    </div>
                  ))}
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* ── Create Rule Modal ────────────────── */}
      <Modal
        title={<span style={{ fontWeight: 700 }}>Create Alert Rule</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} style={{ marginTop: 16 }}>
          <Form.Item name="model_id" label="Model" rules={[{ required: true }]}>
            <Select options={modelOptions} size="large" />
          </Form.Item>
          <Form.Item name="name" label="Rule Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. High drift on amount feature" size="large" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item name="metric_type" label="Metric Type" rules={[{ required: true }]}>
              <Select size="large" options={[
                { value: 'performance', label: 'Performance' },
                { value: 'drift', label: 'Drift' },
                { value: 'fairness', label: 'Fairness' },
                { value: 'traffic', label: 'Traffic' },
              ]} />
            </Form.Item>
            <Form.Item name="metric_name" label="Metric Name" rules={[{ required: true }]}>
              <Input placeholder="e.g. accuracy, psi_age" size="large" />
            </Form.Item>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item name="condition" label="Condition" rules={[{ required: true }]}>
              <Select size="large" options={[
                { value: 'gt', label: 'Greater than (>)' },
                { value: 'lt', label: 'Less than (<)' },
                { value: 'gte', label: 'Greater or equal (>=)' },
                { value: 'lte', label: 'Less or equal (<=)' },
              ]} />
            </Form.Item>
            <Form.Item name="threshold" label="Threshold" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} step={0.01} size="large" />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit" block size="large" style={{ height: 48, marginTop: 8 }}>
            Create Alert Rule
          </Button>
        </Form>
      </Modal>
    </div>
  )
}
