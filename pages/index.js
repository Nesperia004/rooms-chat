import { useState } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { customAlphabet } from 'nanoid'
import { supabase } from '../lib/supabase'

const nanoid = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6)

export default function Home() {
  const router = useRouter()
  const [mode, setMode] = useState(null) // 'create' | 'join'
  const [username, setUsername] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [generatedCode, setGeneratedCode] = useState('')

  const handleCreate = async () => {
    if (!username.trim()) { setError('Enter your name first'); return }
    setLoading(true)
    setError('')
    try {
      const code = nanoid()
      const { error: err } = await supabase.from('rooms').insert({ code, created_by: username.trim() })
      if (err) throw err
      sessionStorage.setItem('username', username.trim())
      router.push(`/room/${code}`)
    } catch (e) {
      setError('Could not create room. Check your connection.')
      setLoading(false)
    }
  }

  const handleJoin = async () => {
    if (!username.trim()) { setError('Enter your name first'); return }
    if (!joinCode.trim()) { setError('Enter a room code'); return }
    setLoading(true)
    setError('')
    try {
      const code = joinCode.trim().toUpperCase()
      const { data, error: err } = await supabase.from('rooms').select('code').eq('code', code).single()
      if (err || !data) { setError('Room not found. Check the code.'); setLoading(false); return }
      sessionStorage.setItem('username', username.trim())
      router.push(`/room/${code}`)
    } catch (e) {
      setError('Could not join room. Check your connection.')
      setLoading(false)
    }
  }

  return (
    <>
      <Head>
        <title>Rooms — Chat together</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>💬</text></svg>" />
      </Head>

      <div className="mesh-bg min-h-screen flex flex-col items-center justify-center p-6 overflow-auto" style={{minHeight:'100dvh'}}>

        {/* Logo */}
        <div className="mb-12 text-center animate-fade-up">
          <div className="animate-float inline-block mb-4">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center glow-accent animate-pulse-glow"
              style={{background:'linear-gradient(135deg,#6c63ff,#ff6b9d)'}}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
          </div>
          <h1 className="font-syne text-4xl font-800 tracking-tight" style={{fontWeight:800}}>
            rooms
          </h1>
          <p style={{color:'var(--text-muted)'}} className="mt-2 text-sm">
            create a space. invite anyone. talk freely.
          </p>
        </div>

        {/* Card */}
        <div className="w-full max-w-sm animate-fade-up" style={{animationDelay:'0.1s',opacity:0,animationFillMode:'forwards'}}>
          <div className="rounded-2xl p-6" style={{background:'var(--surface)',border:'1px solid var(--border)'}}>

            {/* Name input — always visible */}
            <div className="mb-5">
              <label className="block text-xs mb-2 font-medium" style={{color:'var(--text-muted)',letterSpacing:'0.08em',textTransform:'uppercase'}}>
                Your name
              </label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setError('') }}
                onKeyDown={e => { if (e.key === 'Enter' && mode === 'join') handleJoin(); if (e.key === 'Enter' && mode === 'create') handleCreate() }}
                placeholder="how should we call you?"
                maxLength={24}
                className="input-glow w-full px-4 py-3 rounded-xl text-sm transition-all"
                style={{background:'var(--surface2)',border:'1px solid var(--border)',color:'var(--text)'}}
              />
            </div>

            {/* Mode selection */}
            {!mode && (
              <div className="space-y-3">
                <button
                  onClick={() => setMode('create')}
                  className="w-full py-3 rounded-xl font-syne font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                  style={{background:'linear-gradient(135deg,#6c63ff,#8b7fff)',color:'white',boxShadow:'0 4px 20px rgba(108,99,255,0.3)'}}>
                  Create a Room
                </button>
                <button
                  onClick={() => setMode('join')}
                  className="w-full py-3 rounded-xl font-syne font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                  style={{background:'var(--surface2)',border:'1px solid var(--border)',color:'var(--text)'}}>
                  Join with a Code
                </button>
              </div>
            )}

            {/* Create mode */}
            {mode === 'create' && (
              <div className="space-y-3 animate-fade-up">
                <p className="text-xs" style={{color:'var(--text-muted)'}}>
                  A unique room code will be generated for you to share.
                </p>
                <button
                  onClick={handleCreate}
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-syne font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                  style={{background:'linear-gradient(135deg,#6c63ff,#8b7fff)',color:'white',boxShadow:'0 4px 20px rgba(108,99,255,0.3)'}}>
                  {loading ? 'Creating…' : 'Create Room →'}
                </button>
                <button onClick={() => { setMode(null); setError('') }} className="w-full text-xs py-2" style={{color:'var(--text-muted)'}}>
                  ← back
                </button>
              </div>
            )}

            {/* Join mode */}
            {mode === 'join' && (
              <div className="space-y-3 animate-fade-up">
                <div>
                  <label className="block text-xs mb-2 font-medium" style={{color:'var(--text-muted)',letterSpacing:'0.08em',textTransform:'uppercase'}}>
                    Room code
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={e => { setJoinCode(e.target.value.toUpperCase()); setError('') }}
                    onKeyDown={e => e.key === 'Enter' && handleJoin()}
                    placeholder="e.g. AB3X7K"
                    maxLength={6}
                    className="input-glow w-full px-4 py-3 rounded-xl text-sm font-syne tracking-widest transition-all text-center"
                    style={{background:'var(--surface2)',border:'1px solid var(--border)',color:'var(--text)',fontSize:'1.1rem',letterSpacing:'0.25em'}}
                  />
                </div>
                <button
                  onClick={handleJoin}
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-syne font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                  style={{background:'linear-gradient(135deg,#6c63ff,#8b7fff)',color:'white',boxShadow:'0 4px 20px rgba(108,99,255,0.3)'}}>
                  {loading ? 'Joining…' : 'Join Room →'}
                </button>
                <button onClick={() => { setMode(null); setError('') }} className="w-full text-xs py-2" style={{color:'var(--text-muted)'}}>
                  ← back
                </button>
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="mt-3 text-xs text-center animate-fade-up" style={{color:'#ff6b9d'}}>
                {error}
              </p>
            )}
          </div>
        </div>

        <p className="mt-8 text-xs animate-fade-up" style={{color:'var(--text-muted)',animationDelay:'0.2s',opacity:0,animationFillMode:'forwards'}}>
          No account needed · Messages auto-expire · Open source
        </p>
      </div>
    </>
  )
}
