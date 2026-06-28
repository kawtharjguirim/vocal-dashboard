const BASE = '/api'

export async function fetchDashboard() {
  const res = await fetch(`${BASE}/dashboard-data`)
  if (!res.ok) throw new Error('Erreur chargement dashboard')
  return res.json()
}

export async function streamVoiceCommand(command, onChunk, onDone) {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: command }),
  })
  if (!res.ok) throw new Error('Erreur commande vocale')
  await readSSE(res, onChunk, onDone)
}

export async function streamSummary(onChunk, onDone) {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: "Fais-moi un résumé de ma journée : météo, agenda, stats." }),
  })
  if (!res.ok) throw new Error('Erreur résumé')
  await readSSE(res, onChunk, onDone)
}

async function readSSE(res, onChunk, onDone) {
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') { onDone?.(); return }
      try {
        const { text } = JSON.parse(data)
        if (text) onChunk(text)
      } catch {}
    }
  }
  onDone?.()
}