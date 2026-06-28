import { useState, useRef, useCallback, useEffect } from 'react'

export function useSpeech() {
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const [volume, setVolume] = useState(0)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const animFrameRef = useRef(null)
  const streamRef = useRef(null)

  useEffect(() => {
    window.speechSynthesis.getVoices()
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [])

  const startVolumeMonitor = (stream) => {
    const ctx = new AudioContext()
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    const tick = () => {
      const data = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(data)
      const avg = data.reduce((a, b) => a + b, 0) / data.length
      setVolume(Math.min(100, Math.round(avg * 2)))
      animFrameRef.current = requestAnimationFrame(tick)
    }
    tick()
  }

  const getSupportedMimeType = () => {
    const types = ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4']
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type
    }
    return ''
  }

  const startListening = useCallback(async (onResult) => {
    setError('')
    setTranscript('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      startVolumeMonitor(stream)
      const mimeType = getSupportedMimeType()
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : {})
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }
      mediaRecorder.onstop = async () => {
        cancelAnimationFrame(animFrameRef.current)
        setVolume(0)
        stream.getTracks().forEach(t => t.stop())
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/webm' })
        if (audioBlob.size < 1000) {
          setError('Audio trop court. Parlez plus longtemps.')
          setTranscript('')
          return
        }
        setTranscript('⏳ Transcription en cours…')
        try {
          const formData = new FormData()
          const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm'
          formData.append('file', audioBlob, `audio.${ext}`)
          const res = await fetch('/api/transcribe', { method: 'POST', body: formData })
          const data = await res.json()
          if (data.error) {
            setError(`Erreur Whisper : ${data.error}`)
            setTranscript('')
            return
          }
          const text = data.text?.trim()
          if (text) {
            setTranscript(text)
            onResult(text)
          } else {
            setError('Aucune parole détectée. Réessayez.')
            setTranscript('')
          }
        } catch (err) {
          setError('Erreur de connexion au backend.')
          setTranscript('')
        }
      }
      mediaRecorder.start(250)
      setListening(true)
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('Microphone bloqué. Autorisez le micro dans votre navigateur.')
      } else {
        setError(`Erreur microphone : ${err.message}`)
      }
    }
  }, [])

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }
    setListening(false)
  }, [])

  const speak = useCallback((text, onEnd) => {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'fr-FR'
    utterance.rate = 1.0
    const setVoiceAndSpeak = () => {
      const voices = window.speechSynthesis.getVoices()
      const frVoice = voices.find(v => v.lang === 'fr-FR' && v.localService)
        || voices.find(v => v.lang.startsWith('fr')) || voices[0]
      if (frVoice) utterance.voice = frVoice
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => { setSpeaking(false); onEnd?.() }
      utterance.onerror = () => setSpeaking(false)
      window.speechSynthesis.speak(utterance)
    }
    const voices = window.speechSynthesis.getVoices()
    if (voices.length > 0) setVoiceAndSpeak()
    else window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak
  }, [])

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [])

  return { listening, speaking, transcript, error, volume, startListening, stopListening, speak, stopSpeaking }
}