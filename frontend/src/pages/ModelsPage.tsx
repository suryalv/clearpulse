import { useEffect, useState } from 'react'
import { Button, Modal, Form, Input, Select, Tag, message, Empty, Spin } from 'antd'
import { PlusOutlined, RocketOutlined, ClockCircleOutlined, CodeOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import api from '../utils/api'

interface Model {
  id: number
  name: string
  version: string
  description: string | null
  model_type: string
  framework: string | null
  input_schema: { features: { name: string; type: string }[] }
  created_at: string
}

const TYPE_COLORS: Record<string, string> = {
  classification: '#6366f1',
  regression: '#10b981',
  ranking: '#f59e0b',
}

const TYPE_GRADIENTS: Record<string, string> = {
  classification: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.05))',
  regression: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(52, 211, 153, 0.05))',
  ranking: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(251, 191, 36, 0.05))',
}

export default function ModelsPage() {
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const navigate = useNavigate()

  const fetchModels = () => {
    api.get('/models/').then((res) => { setModels(res.data); setLoading(false) })
  }

  useEffect(fetchModels, [])

  const handleCreate = async (values: any) => {
    try {
      const inputSchema = { features: values.features.split(',').map((f: string) => ({ name: f.trim(), type: 'numeric' })) }
      await api.post('/models/', { ...values, input_schema: inputSchema })
      message.success('Model registered successfully')
      setModalOpen(false)
      form.resetFields()
      fetchModels()
    } catch {
      message.error('Failed to create model')
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'flex', justifyContent: 'center', marginTop: 120 }} />

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>Model Registry</h2>
          <p>Manage and monitor all registered ML models</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          size="large"
          onClick={() => setModalOpen(true)}
          style={{ height: 44, paddingInline: 24 }}
        >
          Register Model
        </Button>
      </div>

      {models.length === 0 ? (
        <div className="empty-state">
          <div className="icon"><RocketOutlined /></div>
          <h3>No models registered yet</h3>
          <p>Register your first ML model to start monitoring</p>
        </div>
      ) : (
        <div className="grid-3">
          {models.map((model, i) => (
            <div
              key={model.id}
              className={`model-card animate-in animate-in-${Math.min(i + 1, 6)}`}
              onClick={() => navigate(`/models/${model.id}`)}
              style={{
                background: TYPE_GRADIENTS[model.model_type] || 'var(--bg-card)',
                padding: 24,
                position: 'relative',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
              }}
            >
              <Tag
                className="model-type-badge"
                color={TYPE_COLORS[model.model_type]}
                style={{ position: 'absolute', top: 16, right: 16, borderRadius: 20, fontWeight: 600, fontSize: 11 }}
              >
                {model.model_type}
              </Tag>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12,
                  background: `${TYPE_COLORS[model.model_type]}20`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, color: TYPE_COLORS[model.model_type],
                }}>
                  <CodeOutlined />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#e4e4e7' }}>{model.name}</div>
                  <div style={{ fontSize: 12, color: '#5a5a6e' }}>v{model.version}</div>
                </div>
              </div>

              {model.description && (
                <p style={{ fontSize: 13, color: '#8b8b9e', marginBottom: 16, lineHeight: 1.5 }}>
                  {model.description}
                </p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                {model.input_schema?.features?.slice(0, 4).map(f => (
                  <span key={f.name} style={{
                    fontSize: 11, padding: '2px 10px', borderRadius: 20,
                    background: 'rgba(255,255,255,0.05)', color: '#8b8b9e',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}>
                    {f.name}
                  </span>
                ))}
                {(model.input_schema?.features?.length ?? 0) > 4 && (
                  <span style={{ fontSize: 11, color: '#5a5a6e' }}>+{model.input_schema.features.length - 4} more</span>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 12 }}>
                {model.framework && (
                  <span style={{ fontSize: 12, color: '#5a5a6e' }}>
                    <CodeOutlined style={{ marginRight: 4 }} />{model.framework}
                  </span>
                )}
                <span style={{ fontSize: 12, color: '#5a5a6e' }}>
                  <ClockCircleOutlined style={{ marginRight: 4 }} />
                  {new Date(model.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        title={<span style={{ fontWeight: 700 }}>Register New Model</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} style={{ marginTop: 16 }}>
          <Form.Item name="name" label="Model Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. fraud_detector" size="large" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item name="version" label="Version" rules={[{ required: true }]}>
              <Input placeholder="1.0.0" size="large" />
            </Form.Item>
            <Form.Item name="model_type" label="Type" rules={[{ required: true }]}>
              <Select size="large" options={[
                { value: 'classification', label: 'Classification' },
                { value: 'regression', label: 'Regression' },
                { value: 'ranking', label: 'Ranking' },
              ]} />
            </Form.Item>
          </div>
          <Form.Item name="framework" label="Framework">
            <Input placeholder="sklearn, xgboost, pytorch..." size="large" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea placeholder="Brief description of the model..." rows={2} />
          </Form.Item>
          <Form.Item name="features" label="Feature Names (comma-separated)" rules={[{ required: true }]}>
            <Input placeholder="age, income, score, category" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large" style={{ height: 48, marginTop: 8 }}>
            Register Model
          </Button>
        </Form>
      </Modal>
    </div>
  )
}
