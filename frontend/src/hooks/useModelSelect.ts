import { useEffect, useState } from 'react'
import api from '../utils/api'

interface Model {
  id: number
  name: string
  version: string
}

export function useModelSelect() {
  const [models, setModels] = useState<Model[]>([])

  useEffect(() => {
    api.get('/models/').then((res) => setModels(res.data)).catch(() => {})
  }, [])

  const modelOptions = models.map((m) => ({
    value: m.id,
    label: `${m.name} (v${m.version})`,
  }))

  return { models, modelOptions }
}
