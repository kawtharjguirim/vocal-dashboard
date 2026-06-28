import React from 'react'

export default function AgendaCard({ data }) {
  if (!data) return <div style={card}><div style={skeleton} /></div>

  const now = new Date()
  const currentMin = now.getHours() * 60 + now.getMinutes()

  return (
    <div style={card}>
      <div style={header}>
        <span style={label}>Agenda du jour</span>
        <span style={count}>{data.length} événements</span>
      </div>
      <div style={list}>
        {data.map((event, i) => {
          const [h, m] = event.time.split(':').map(Number)
          const eventMin = h * 60 + m
          const isPast = eventMin + event.duration < currentMin
          const isCurrent = eventMin <= currentMin && currentMin < eventMin + event.duration
          return (
            <div key={i} style={{ ...item, opacity: isPast ? 0.4 : 1 }}>
              <div style={{ ...timeDot, background: isCurrent ? 'var(--sun)' : 'var(--border2)' }}>
                {isCurrent && <div style={pulse} />}
              </div>
              <span style={{ ...time, color: isCurrent ? 'var(--sun)' : 'var(--text3)' }}>{event.time}</span>
              <span style={{ ...title, color: isCurrent ? 'var(--sun)' : 'var(--text)', fontWeight: isCurrent ? 600 : 400 }}>
                {event.title}
              </span>
              <span style={duration}>{event.duration} min</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const card = { background: 'var(--bg2)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', padding: '24px', animation: 'fadein 0.5s ease' }
const header = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }
const label = { fontSize: 12, color: 'var(--text3)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase' }
const count = { fontSize: 12, color: 'var(--text3)', background: 'var(--sun-bg)', padding: '3px 10px', borderRadius: 20, border: '0.5px solid var(--border2)' }
const list = { display: 'flex', flexDirection: 'column', gap: 14 }
const item = { display: 'flex', alignItems: 'center', gap: 12, transition: 'opacity 0.3s' }
const timeDot = { width: 8, height: 8, borderRadius: '50%', flexShrink: 0, position: 'relative' }
const pulse = { position: 'absolute', inset: 0, borderRadius: '50%', background: 'var(--sun)', animation: 'pulse-sun 1.5s ease-out infinite' }
const time = { fontSize: 13, fontFamily: 'var(--font-mono)', minWidth: 40 }
const title = { fontSize: 15, flex: 1 }
const duration = { fontSize: 12, color: 'var(--text3)', marginLeft: 'auto', flexShrink: 0 }
const skeleton = { height: 140, background: 'var(--bg3)', borderRadius: 8 }
