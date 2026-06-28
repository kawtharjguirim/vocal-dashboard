import React, { useState, useRef } from 'react'
import { useSpeech } from '../hooks/useSpeech'
import { streamVoiceCommand, streamSummary } from '../services/api'

export default function VoiceAssistant() {
  const { listening, speaking, transcript, error, volume, startListening, stopListening, speak, stopSpeaking } = useSpeech()
  const [response, setResponse] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const inputRef = useRef(null)

  const handleCommand = async (command) => {
    if (!command.trim()) return
    setLoading(true)
    setResponse('')
    let full = ''
    try {
      await streamVoiceCommand(
        command,
        (chunk) => { full += chunk; setResponse(prev => prev + chunk) },
        () => { setLoading(false); setHistory(h => [...h.slice(-4), { command, response: full }]); speak(full) }
      )
    } catch {
      setLoading(false)
      setResponse('Erreur de connexion au serveur.')
    }
  }

  const handleVoice = () => {
    if (listening) { stopListening(); return }
    if (speaking) { stopSpeaking(); return }
    startListening(handleCommand)
  }

  const handleSummary = async () => {
    setLoading(true)
    setResponse('')
    let full = ''
    try {
      await streamSummary(
        (chunk) => { full += chunk; setResponse(prev => prev + chunk) },
        () => { setLoading(false); speak(full) }
      )
    } catch { setLoading(false) }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      const val = inputRef.current.value.trim()
      if (val) { handleCommand(val); inputRef.current.value = '' }
    }
  }

  // Barres de visualisation volume
  const barColors = ['var(--coral)', 'var(--sun)', 'var(--coral)', 'var(--sun2)', 'var(--coral)']
  const bars = Array.from({ length: 20 }, (_, i) => {
    const threshold = (i / 20) * 100
    const active = listening && volume > threshold
    return (
      <div key={i} style={{
        width: 3, height: 20, borderRadius: 2,
        background: active ? barColors[i % barColors.length] : 'var(--border2)',
        transition: 'background 0.1s'
      }} />
    )
  })

  return (
    <div style={wrap}>

      <div style={topRow}>
        <button
          style={{ ...micBtn, ...(listening ? micActive : {}), ...(speaking ? micSpeaking : {}) }}
          onClick={handleVoice}
          aria-label={listening ? 'Arrêter' : 'Parler'}
        >
          {speaking ? <WaveIcon /> : listening ? <StopIcon /> : <MicIcon />}
        </button>

        {/* Visualisation volume */}
        {listening && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
            {bars}
          </div>
        )}

        {!listening && (
          <div style={{ flex: 1 }}>
            {speaking && <span style={statusText('var(--coral)')}>🔊 Lecture en cours…</span>}
            {loading && !speaking && <span style={statusText('var(--ocean)')}>⏳ Réponse en cours…</span>}
            {!speaking && !loading && <span style={statusText('var(--text3)')}>Cliquez sur le micro pour parler</span>}
          </div>
        )}

        <button style={summaryBtn} onClick={handleSummary} disabled={loading || listening}>
          🌴 Résumé du jour
        </button>
      </div>

      {/* Statut écoute */}
      {listening && (
        <div style={listeningBanner}>
          <div style={pulseDot} />
          <span style={{ color: 'var(--coral)', fontSize: 13 }}>
            {transcript === 'Transcription en cours…' ? '⏳ Envoi à Groq Whisper…' : "J'écoute… Cliquez sur ⏹ pour arrêter"}
          </span>
        </div>
      )}

      {/* Texte transcrit */}
      {transcript && transcript !== 'Transcription en cours…' && (
        <div style={transcriptBox}>
          <span style={boxLabel('var(--coral)')}>🎤 Vous avez dit :</span>
          <span style={{ fontSize: 15, color: 'var(--text)', fontStyle: 'italic', lineHeight: 1.5 }}>{transcript}</span>
        </div>
      )}

      {/* Traitement Whisper */}
      {transcript === 'Transcription en cours…' && (
        <div style={{ ...transcriptBox, borderColor: 'var(--sun-bdr)', background: 'var(--sun-bg)' }}>
          <span style={{ fontSize: 13, color: 'var(--sun)' }}>⏳ Groq Whisper transcrit l'audio…</span>
        </div>
      )}

      {/* Erreur */}
      {error && <div style={errorBox}>⚠️ {error}</div>}

      {/* Réponse IA */}
      {response && (
        <div style={responseBox}>
          <div style={boxLabel('var(--ocean)')}>🤖 Assistant :</div>
          <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.7, margin: 0 }}>{response}</p>
        </div>
      )}

      {/* Champ texte */}
      <input
        ref={inputRef}
        style={textInput}
        placeholder="Ou tapez une commande… (Entrée pour envoyer)"
        onKeyDown={handleKeyDown}
      />

      {/* Historique */}
      {history.length > 0 && (
        <div style={historyBox}>
          <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Historique</div>
          {history.slice().reverse().map((h, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>▸ {h.command}</span>
              <span style={{ fontSize: 13, color: 'var(--text2)' }}>{h.response}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MicIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3"/>
      <path d="M5 10a7 7 0 0 0 14 0"/>
      <line x1="12" y1="19" x2="12" y2="22"/>
      <line x1="8" y1="22" x2="16" y2="22"/>
    </svg>
  )
}
function StopIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
}
function WaveIcon() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 22 }}>
      {[0, 0.15, 0.3, 0.45, 0.3].map((d, i) => (
        <div key={i} style={{ width: 3, height: 16, background: 'currentColor', borderRadius: 2, animation: `wave-bar 0.8s ease-in-out ${d}s infinite` }} />
      ))}
    </div>
  )
}

const wrap = { display: 'flex', flexDirection: 'column', gap: 12 }
const topRow = { display: 'flex', alignItems: 'center', gap: 12 }
const statusText = (c) => ({ fontSize: 13, color: c, fontStyle: 'italic' })
const micBtn = { width: 52, height: 52, borderRadius: '50%', border: '0.5px solid var(--sun-bdr)', background: 'var(--sun-bg)', color: 'var(--sun)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all .2s', flexShrink: 0 }
const micActive = { background: 'rgba(249,115,22,0.15)', border: '0.5px solid rgba(249,115,22,0.4)', color: 'var(--coral)' }
const micSpeaking = { background: 'var(--ocean-bg)', border: '0.5px solid var(--ocean-bdr)', color: 'var(--ocean)' }
const summaryBtn = { display: 'flex', alignItems: 'center', gap: 7, padding: '9px 14px', background: 'var(--sun-bg)', border: '0.5px solid var(--sun-bdr)', borderRadius: 8, color: 'var(--text2)', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap' }
const listeningBanner = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 13px', background: 'var(--coral-bg)', border: '0.5px solid var(--coral-bdr)', borderRadius: 8 }
const pulseDot = { width: 8, height: 8, borderRadius: '50%', background: 'var(--coral)', animation: 'pulse-sun 1s ease-out infinite', flexShrink: 0 }
const transcriptBox = { padding: '10px 14px', background: 'var(--coral-bg)', border: '0.5px solid var(--coral-bdr)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 5 }
const boxLabel = (c) => ({ fontSize: 11, color: c, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.04em' })
const errorBox = { padding: '9px 13px', background: 'var(--red-bg)', border: '0.5px solid rgba(220,38,38,0.25)', borderRadius: 8, fontSize: 13, color: 'var(--red)' }
const responseBox = { padding: '13px 15px', background: 'var(--ocean-bg)', border: '0.5px solid var(--ocean-bdr)', borderRadius: 8 }
const textInput = { width: '100%', padding: '10px 13px', background: 'var(--sun-bg)', border: '0.5px solid var(--border2)', borderRadius: 8, color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }
const historyBox = { borderTop: '0.5px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 150, overflowY: 'auto' }
