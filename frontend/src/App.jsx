import React, { useState, useEffect } from 'react'
import WeatherCard from './components/WeatherCard'
import AgendaCard from './components/AgendaCard'
import StatsCard from './components/StatsCard'
import VoiceAssistant from './components/VoiceAssistant'
import { fetchDashboard } from './services/api'

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [time, setTime] = useState(new Date())
  const [calendarStatus, setCalendarStatus] = useState('unknown') // 'unknown' | 'connected' | 'disconnected'

  useEffect(() => {
    let active = true
    const load = () => {
      fetchDashboard()
        .then(d => { if (active) { setData(d); setError(null) } })
        .catch(() => { if (active) setError('Impossible de contacter le backend. Vérifiez que FastAPI tourne sur le port 8000.') })
    }
    load()
    const interval = setInterval(load, 15000)
    return () => { active = false; clearInterval(interval) }
  }, [])

  // Vérifier le statut Google Calendar au chargement + gérer le retour OAuth
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('google_auth') === 'success') {
      setCalendarStatus('connected')
      window.history.replaceState({}, '', window.location.pathname)
      // Recharger les données immédiatement
      fetchDashboard()
        .then(d => { setData(d); setError(null) })
        .catch(() => {})
    } else {
      // Vérifier si déjà connecté
      fetch('/api/auth/google/status')
        .then(r => r.json())
        .then(d => setCalendarStatus(d.connected ? 'connected' : 'disconnected'))
        .catch(() => setCalendarStatus('disconnected'))
    }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const greeting = () => {
    const h = time.getHours()
    if (h < 12) return 'Bonjour'
    if (h < 18) return 'Bon après-midi'
    return 'Bonsoir'
  }

  const handleConnectGoogle = () => {
    window.location.href = '/api/auth/google'
  }

  return (
    <div style={root}>
      <header style={header}>
        <div>
          <h1 style={h1}>{greeting()}</h1>
          <p style={subtitle}>
            {time.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            {' · '}
            <span style={clock}>{time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </p>
        </div>
        <div style={headerRight}>
          {calendarStatus === 'disconnected' && (
            <button style={connectBtn} onClick={handleConnectGoogle}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Connecter Google Calendar
            </button>
          )}
          {calendarStatus === 'connected' && (
            <div style={calBadge}>
              <span>📅</span>
              Google Calendar connecté
            </div>
          )}
          <div style={badge}>
            <div style={dot}><div style={dotPulse} /></div>
            Assistant vocal actif
          </div>
        </div>
      </header>

      {error && (
        <div style={errorBanner}>
          <span>⚠️</span> {error}
        </div>
      )}

      <main style={mainGrid}>
        <section style={leftCol}>
          <WeatherCard data={data?.weather} />
          <AgendaCard data={data?.agenda} />
          <StatsCard data={data?.stats} />
        </section>

        <section style={rightCol}>
          <div style={assistantCard}>
            <div style={assistantHeader}>
              <span style={assistantLabel}>Assistant vocal</span>
              <span style={assistantHint}>Parlez ou tapez une commande</span>
            </div>
            <VoiceAssistant />
          </div>

          <div style={tipsCard}>
            <p style={tipsTitle}>Commandes suggérées</p>
            <div style={tipsList}>
              {[
                { text: '🌅 Résume ma journée', bg: 'var(--sun-bg)', bdr: 'var(--sun-bdr)' },
                { text: '🌊 Quelle météo ?', bg: 'var(--ocean-bg)', bdr: 'var(--ocean-bdr)' },
                { text: '🗓 Mes prochains RDV ?', bg: 'var(--coral-bg)', bdr: 'var(--coral-bdr)' },
                { text: '✅ Tâches restantes ?', bg: 'var(--lime-bg)', bdr: 'var(--lime-bdr)' },
              ].map((tip, i) => (
                <span key={i} style={{ ...tipChip, background: tip.bg, border: `0.5px solid ${tip.bdr}` }}>{tip.text}</span>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

/* ─── Layout ─── */
const root = { minHeight: '100vh', padding: '36px 40px', maxWidth: 1400, margin: '0 auto' }
const header = { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 40, paddingBottom: 28, borderBottom: '1px solid var(--border)' }
const headerRight = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'flex-end' }

/* ─── Titres ─── */
const h1 = { fontSize: 42, fontWeight: 300, color: 'var(--text)', letterSpacing: '-0.02em' }
const subtitle = { fontSize: 16, color: 'var(--text3)', marginTop: 6, textTransform: 'capitalize' }
const clock = { fontFamily: 'var(--font-mono)', letterSpacing: '0.04em' }

/* ─── Badges header ─── */
const badge = { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--text2)', background: 'var(--sun-bg)', border: '0.5px solid var(--sun-bdr)', padding: '8px 16px', borderRadius: 20 }
const dot = { width: 9, height: 9, borderRadius: '50%', background: 'var(--sun)', position: 'relative' }
const dotPulse = { position: 'absolute', inset: 0, borderRadius: '50%', background: 'var(--sun)', animation: 'pulse-sun 1.8s ease-out infinite' }

const calBadge = { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--lime)', background: 'var(--lime-bg)', border: '0.5px solid var(--lime-bdr)', padding: '8px 16px', borderRadius: 20 }

const connectBtn = {
  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500,
  color: '#1a1a1a', background: '#ffffff', border: '1px solid rgba(0,0,0,0.15)',
  padding: '8px 16px', borderRadius: 20, cursor: 'pointer',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)', transition: 'box-shadow 0.2s'
}

/* ─── Grille principale ─── */
const mainGrid = { display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: 24, alignItems: 'start' }
const leftCol = { display: 'flex', flexDirection: 'column', gap: 20 }
const rightCol = { display: 'flex', flexDirection: 'column', gap: 20, position: 'sticky', top: 28 }

/* ─── Assistant ─── */
const assistantCard = { background: 'var(--bg2)', border: '0.5px solid var(--border2)', borderRadius: 'var(--radius)', padding: '24px' }
const assistantHeader = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--border)' }
const assistantLabel = { fontSize: 13, color: 'var(--text3)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase' }
const assistantHint = { fontSize: 13, color: 'var(--text3)', fontStyle: 'italic' }

/* ─── Erreur ─── */
const errorBanner = { display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', background: 'var(--red-bg)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: 'var(--radius-sm)', fontSize: 15, color: 'var(--red)', marginBottom: 24 }

/* ─── Tips ─── */
const tipsCard = { background: 'var(--bg2)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', padding: '18px 22px' }
const tipsTitle = { fontSize: 13, color: 'var(--text3)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 14 }
const tipsList = { display: 'flex', flexWrap: 'wrap', gap: 10 }
const tipChip = { fontSize: 13, color: 'var(--text2)', padding: '7px 14px', borderRadius: 20, cursor: 'pointer' }
