import React from 'react'

export default function StatsCard({ data }) {
  if (!data) return <div style={card}><div style={skeleton} /></div>

  const progress = Math.round((data.tasks_done / data.tasks_total) * 100)

  return (
    <div style={card}>
      <div style={header}>
        <span style={label}>Stats du jour</span>
      </div>
      <div style={grid}>
        <Stat value={`${data.tasks_done}/${data.tasks_total}`} sub="tâches" color="var(--sun)" bg="var(--sun-bg)" bdr="var(--sun-bdr)" />
        <Stat value={`${data.focus_hours}h`} sub="focus" color="var(--lime)" bg="var(--lime-bg)" bdr="var(--lime-bdr)" />
        <Stat value={data.commits} sub="commits" color="var(--ocean)" bg="var(--ocean-bg)" bdr="var(--ocean-bdr)" />
        <Stat value={data.emails_unread} sub="emails" color="var(--coral)" bg="var(--coral-bg)" bdr="var(--coral-bdr)" />
      </div>
      <div style={progressWrap}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={progressLabel}>Avancement tâches</span>
          <span style={progressLabel}>{progress}%</span>
        </div>
        <div style={bar}>
          <div style={{ ...fill, width: `${progress}%` }} />
        </div>
      </div>
    </div>
  )
}

function Stat({ value, sub, color, bg, bdr }) {
  return (
    <div style={{ ...statBox, background: bg, border: `0.5px solid ${bdr}` }}>
      <span style={{ ...statVal, color }}>{value}</span>
      <span style={statSub}>{sub}</span>
    </div>
  )
}

const card = { background: 'var(--bg2)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', padding: '24px', animation: 'fadein 0.6s ease' }
const header = { marginBottom: 18 }
const label = { fontSize: 12, color: 'var(--text3)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase' }
const grid = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }
const statBox = { borderRadius: 'var(--radius-sm)', padding: '16px 18px' }
const statVal = { display: 'block', fontSize: 26, fontWeight: 500, fontFamily: 'var(--font-mono)', lineHeight: 1.2 }
const statSub = { fontSize: 12, color: 'var(--text3)', marginTop: 3, display: 'block' }
const progressWrap = {}
const progressLabel = { fontSize: 13, color: 'var(--text3)' }
const bar = { height: 7, background: 'var(--sun-bg)', borderRadius: 4, overflow: 'hidden', border: '0.5px solid var(--sun-bdr)' }
const fill = { height: '100%', background: 'var(--sun)', borderRadius: 4, transition: 'width 0.8s ease' }
const skeleton = { height: 170, background: 'var(--bg3)', borderRadius: 8 }
