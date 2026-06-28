import React from 'react'

const weatherIcon = (desc = '') => {
  if (!desc) return '🌤'
  const d = desc.toLowerCase()
  if (d.includes('pluie') || d.includes('rain')) return '🌧'
  if (d.includes('nuage') || d.includes('cloud')) return '☁️'
  if (d.includes('soleil') || d.includes('clear') || d.includes('dégagé')) return '🌞'
  if (d.includes('neige') || d.includes('snow')) return '❄️'
  if (d.includes('orage') || d.includes('storm')) return '⛈'
  return '🌤'
}

export default function WeatherCard({ data }) {
  if (!data) return <div style={card}><div style={skeleton} /></div>

  return (
    <div style={card}>
      <div style={header}>
        <span style={label}>Météo · {data.city}</span>
        <span style={icon}>{weatherIcon(data.description)}</span>
      </div>
      <div style={tempRow}>
        <span style={temp}>{data.temp}°</span>
        <span style={feels}>ressenti {data.feels_like}°</span>
      </div>
      <p style={desc}>{data.description}</p>
      <div style={meta}>
        <span style={oceanChip}>💧 {data.humidity}%</span>
        <span style={oceanChip}>🌊 {data.wind} km/h</span>
        {data.uv && <span style={coralChip}>UV {data.uv}</span>}
      </div>
    </div>
  )
}

const card = { background: 'var(--sun-bg)', border: '0.5px solid var(--sun-bdr)', borderRadius: 'var(--radius)', padding: '24px', animation: 'fadein 0.4s ease' }
const header = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }
const label = { fontSize: 12, color: 'var(--text3)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase' }
const icon = { fontSize: 36, display: 'inline-block', animation: 'float 3s ease-in-out infinite' }
const tempRow = { display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 6 }
const temp = { fontSize: 56, fontWeight: 300, color: 'var(--text)', lineHeight: 1 }
const feels = { fontSize: 15, color: 'var(--text2)' }
const desc = { fontSize: 15, color: 'var(--text2)', marginBottom: 16 }
const meta = { display: 'flex', gap: 8, flexWrap: 'wrap' }
const oceanChip = { fontSize: 12, color: 'var(--text2)', background: 'var(--ocean-bg)', padding: '4px 12px', borderRadius: 20, border: '0.5px solid var(--ocean-bdr)' }
const coralChip = { fontSize: 12, color: 'var(--coral)', background: 'var(--coral-bg)', padding: '4px 12px', borderRadius: 20, border: '0.5px solid var(--coral-bdr)' }
const skeleton = { height: 130, background: 'var(--bg3)', borderRadius: 8 }
