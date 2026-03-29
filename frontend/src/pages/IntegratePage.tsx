import { useState } from 'react'
import { Select, Button, message, Tabs } from 'antd'
import { CopyOutlined, CheckOutlined, CodeOutlined, ThunderboltOutlined, ApiOutlined, Html5Outlined } from '@ant-design/icons'
import { useModelSelect } from '../hooks/useModelSelect'
import { useAuthStore } from '../stores/auth'

export default function IntegratePage() {
  const { modelOptions } = useModelSelect()
  const token = useAuthStore((s) => s.token)
  const [selectedModel, setSelectedModel] = useState<number | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    message.success('Copied to clipboard!')
    setTimeout(() => setCopied(null), 2000)
  }

  const CopyButton = ({ text, id }: { text: string; id: string }) => (
    <Button
      type="primary"
      icon={copied === id ? <CheckOutlined /> : <CopyOutlined />}
      onClick={() => copyToClipboard(text, id)}
      style={{ marginTop: 12 }}
    >
      {copied === id ? 'Copied!' : 'Copy to Clipboard'}
    </Button>
  )

  const scriptSnippet = `<script
  src="http://localhost:8000/tracker.js"
  data-token="${token || 'YOUR_TOKEN'}"
  data-model="${selectedModel || 'MODEL_ID'}"
  data-debug="true">
</script>`

  const manualJsSnippet = `// Log a prediction manually
ClearPulse.log({
  inputs: { age: 30, income: 50000, credit_score: 720 },
  outputs: { class: 1, probability: 0.87 }
})

// Later, when you know the actual result:
ClearPulse.logActual("request-id", { class: 1 })`

  const autoSnippet = `<!-- Auto-captures any fetch/XHR calls to /predict, /inference, /score, /classify -->
<!-- Just add the script tag — no other code needed -->

<script
  src="http://localhost:8000/tracker.js"
  data-token="${token || 'YOUR_TOKEN'}"
  data-model="${selectedModel || 'MODEL_ID'}"
  data-endpoints="/api/predict,/api/score"
  data-debug="true">
</script>

<!-- Now any call like this is automatically captured: -->
<script>
  fetch('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ age: 30, income: 50000 })
  })
  // ClearPulse auto-logs the input, output, and latency!
</script>`

  const curlSnippet = `# Log from any language — just hit the API
curl -X POST http://localhost:8000/api/v1/track/event \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${token || 'YOUR_TOKEN'}" \\
  -d '{
    "model_id": ${selectedModel || 'MODEL_ID'},
    "input_data": {"age": 30, "income": 50000},
    "prediction": {"class": 1, "probability": 0.87},
    "latency_ms": 45.2,
    "segment": "production"
  }'`

  const pythonSnippet = `import requests

requests.post("http://localhost:8000/api/v1/track/event",
    headers={"Authorization": "Bearer ${token || 'YOUR_TOKEN'}"},
    json={
        "model_id": ${selectedModel || 'MODEL_ID'},
        "input_data": {"age": 30, "income": 50000},
        "prediction": {"class": 1, "probability": 0.87}
    }
)`

  const nodeSnippet = `fetch("http://localhost:8000/api/v1/track/event", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer ${token || 'YOUR_TOKEN'}"
  },
  body: JSON.stringify({
    model_id: ${selectedModel || 'MODEL_ID'},
    input_data: { age: 30, income: 50000 },
    prediction: { class: 1, probability: 0.87 }
  })
})`

  return (
    <div>
      <div className="page-header">
        <h2>Connect Your App</h2>
        <p>Add monitoring to any application with a single line of code</p>
      </div>

      {/* Model Selector */}
      <div className="filter-bar" style={{ marginBottom: 24 }}>
        <span style={{ color: '#8b8b9e', fontWeight: 500 }}>Select your model:</span>
        <Select
          options={modelOptions}
          style={{ width: 280 }}
          placeholder="Choose a registered model"
          size="large"
          onChange={(v) => setSelectedModel(v)}
        />
        {!selectedModel && (
          <span style={{ color: '#f59e0b', fontSize: 13 }}>
            Select a model to generate your snippet
          </span>
        )}
      </div>

      {/* Integration Methods */}
      <Tabs
        size="large"
        items={[
          {
            key: 'script',
            label: <span><Html5Outlined /> Script Tag (Easiest)</span>,
            children: (
              <div>
                <div className="chart-container" style={{ marginBottom: 20 }}>
                  <div className="chart-title">
                    <ThunderboltOutlined style={{ marginRight: 8, color: '#10b981' }} />
                    Step 1: Paste this ONE line in your HTML
                  </div>
                  <p style={{ color: '#8b8b9e', fontSize: 14, margin: '8px 0 16px' }}>
                    Add this script tag anywhere in your app's HTML. It works with any framework — React, Vue, Angular, plain HTML, anything.
                  </p>
                  <pre style={{
                    background: '#0d0d14', padding: 20, borderRadius: 12,
                    border: '1px solid #1f1f2e', overflow: 'auto',
                    color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                  }}>
                    <code>{scriptSnippet}</code>
                  </pre>
                  <CopyButton text={scriptSnippet} id="script" />
                </div>

                <div className="chart-container" style={{ marginBottom: 20 }}>
                  <div className="chart-title">
                    <CodeOutlined style={{ marginRight: 8, color: '#6366f1' }} />
                    Step 2 (Optional): Log manually from JavaScript
                  </div>
                  <p style={{ color: '#8b8b9e', fontSize: 14, margin: '8px 0 16px' }}>
                    If your ML calls don't match the auto-capture patterns, log manually:
                  </p>
                  <pre style={{
                    background: '#0d0d14', padding: 20, borderRadius: 12,
                    border: '1px solid #1f1f2e', overflow: 'auto',
                    color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                  }}>
                    <code>{manualJsSnippet}</code>
                  </pre>
                  <CopyButton text={manualJsSnippet} id="manual" />
                </div>

                <div className="chart-container">
                  <div className="chart-title">That's it!</div>
                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', padding: '8px 0' }}>
                    {['Predictions logged automatically', 'Latency tracked', 'View in Dashboard', 'Set up Alerts'].map(item => (
                      <span key={item} className="metric-badge success">
                        <CheckOutlined /> {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: 'auto',
            label: <span><ThunderboltOutlined /> Auto-Capture</span>,
            children: (
              <div className="chart-container">
                <div className="chart-title">
                  <ThunderboltOutlined style={{ marginRight: 8, color: '#f59e0b' }} />
                  Auto-Capture Mode — Zero Code Changes
                </div>
                <p style={{ color: '#8b8b9e', fontSize: 14, margin: '8px 0 16px' }}>
                  The tracker automatically intercepts <code style={{ background: '#1f1f2e', padding: '2px 6px', borderRadius: 4 }}>fetch()</code> and{' '}
                  <code style={{ background: '#1f1f2e', padding: '2px 6px', borderRadius: 4 }}>XMLHttpRequest</code> calls
                  to ML endpoints. Use <code style={{ background: '#1f1f2e', padding: '2px 6px', borderRadius: 4 }}>data-endpoints</code> to specify which URLs to watch.
                </p>
                <pre style={{
                  background: '#0d0d14', padding: 20, borderRadius: 12,
                  border: '1px solid #1f1f2e', overflow: 'auto',
                  color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                }}>
                  <code>{autoSnippet}</code>
                </pre>
                <CopyButton text={autoSnippet} id="auto" />

                <div style={{ marginTop: 20, padding: 16, background: 'rgba(245, 158, 11, 0.08)', borderRadius: 12, border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                  <strong style={{ color: '#fbbf24' }}>Auto-detected endpoints:</strong>
                  <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['/predict', '/inference', '/score', '/classify', '/forecast', '/recommend', '/api/ml', '/model/'].map(ep => (
                      <code key={ep} style={{ background: '#1f1f2e', padding: '4px 10px', borderRadius: 6, fontSize: 12, color: '#fbbf24' }}>{ep}</code>
                    ))}
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: 'api',
            label: <span><ApiOutlined /> REST API</span>,
            children: (
              <div>
                <div className="chart-container" style={{ marginBottom: 20 }}>
                  <div className="chart-title">cURL</div>
                  <pre style={{
                    background: '#0d0d14', padding: 20, borderRadius: 12,
                    border: '1px solid #1f1f2e', overflow: 'auto',
                    color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                  }}>
                    <code>{curlSnippet}</code>
                  </pre>
                  <CopyButton text={curlSnippet} id="curl" />
                </div>

                <div className="grid-2">
                  <div className="chart-container">
                    <div className="chart-title">Python</div>
                    <pre style={{
                      background: '#0d0d14', padding: 20, borderRadius: 12,
                      border: '1px solid #1f1f2e', overflow: 'auto',
                      color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                    }}>
                      <code>{pythonSnippet}</code>
                    </pre>
                    <CopyButton text={pythonSnippet} id="python" />
                  </div>

                  <div className="chart-container">
                    <div className="chart-title">Node.js / JavaScript</div>
                    <pre style={{
                      background: '#0d0d14', padding: 20, borderRadius: 12,
                      border: '1px solid #1f1f2e', overflow: 'auto',
                      color: '#e4e4e7', fontSize: 13, lineHeight: 1.6,
                    }}>
                      <code>{nodeSnippet}</code>
                    </pre>
                    <CopyButton text={nodeSnippet} id="node" />
                  </div>
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  )
}
