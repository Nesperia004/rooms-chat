import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { supabase } from '../../lib/supabase'
import { format, isToday, isYesterday } from 'date-fns'

export default function RoomPage() {
  const router = useRouter()
  const { code } = router.query
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [username, setUsername] = useState('')
  const [uploading, setUploading] = useState(false)
  const [members, setMembers] = useState([])
  const [copied, setCopied] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const bottomRef = useRef(null)
  const fileRef = useRef(null)
  const channelRef = useRef(null)

  // Load username from session
  useEffect(() => {
    if (typeof window === 'undefined') return
    const name = sessionStorage.getItem('username')
    if (!name) { router.replace('/'); return }
    setUsername(name)
  }, [router])

  // Load existing messages
  const loadMessages = useCallback(async () => {
    if (!code) return
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: true })
      .limit(200)
    if (data) setMessages(data)
  }, [code])

  useEffect(() => { loadMessages() }, [loadMessages])

  // Realtime subscription
  useEffect(() => {
    if (!code) return
    const channel = supabase
      .channel(`room:${code}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `room_code=eq.${code}`
      }, (payload) => {
        setMessages(prev => {
          const exists = prev.find(m => m.id === payload.new.id)
          return exists ? prev : [...prev, payload.new]
        })
      })
      .subscribe()
    channelRef.current = channel
    return () => { supabase.removeChannel(channel) }
  }, [code])

  // Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (content, type = 'text') => {
    if (!content.trim() && type === 'text') return
    const msg = {
      room_code: code,
      username,
      content,
      type,
      created_at: new Date().toISOString(),
    }
    setText('')
    const { error } = await supabase.from('messages').insert(msg)
    if (error) console.error(error)
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { alert('Max 5MB per image'); return }
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `${code}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('chat-images').upload(path, file, { upsert: false })
      if (upErr) throw upErr
      const { data: { publicUrl } } = supabase.storage.from('chat-images').getPublicUrl(path)
      await sendMessage(publicUrl, 'image')
    } catch (e) {
      alert('Image upload failed: ' + e.message)
    }
    setUploading(false)
    e.target.value = ''
  }

  const copyCode = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const formatTime = (ts) => {
    const d = new Date(ts)
    if (isToday(d)) return format(d, 'HH:mm')
    if (isYesterday(d)) return `Yesterday ${format(d, 'HH:mm')}`
    return format(d, 'MMM d, HH:mm')
  }

  // Group messages by date
  const groupedMessages = messages.reduce((acc, msg) => {
    const date = format(new Date(msg.created_at), 'yyyy-MM-dd')
    if (!acc[date]) acc[date] = []
    acc[date].push(msg)
    return acc
  }, {})

  const getDateLabel = (dateStr) => {
    const d = new Date(dateStr)
    if (isToday(d)) return 'Today'
    if (isYesterday(d)) return 'Yesterday'
    return format(d, 'MMMM d, yyyy')
  }

  const avatarColor = (name) => {
    const colors = ['#6c63ff','#ff6b9d','#63ffda','#ffd663','#ff8c63','#63b3ff']
    let hash = 0
    for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash)
    return colors[Math.abs(hash) % colors.length]
  }

  if (!code) return null

  return (
    <>
      <Head>
        <title>Room {code} · rooms</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>

      <div className="flex flex-col h-screen" style={{background:'var(--bg)', maxHeight:'100dvh'}}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 shrink-0"
          style={{background:'var(--surface)',borderBottom:'1px solid var(--border)',backdropFilter:'blur(12px)'}}>
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/')} className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-white/5"
              style={{color:'var(--text-muted)'}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M19 12H5M12 5l-7 7 7 7"/>
              </svg>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-syne font-bold text-sm" style={{color:'var(--text)'}}>Room</h2>
                <button onClick={copyCode} className="code-pill px-2 py-0.5 rounded-md text-xs font-syne font-bold tracking-widest transition-all hover:scale-105"
                  style={{color: copied ? '#63ffda' : 'var(--accent)'}}>
                  {copied ? '✓ Copied' : code}
                </button>
              </div>
              <p className="text-xs mt-0.5" style={{color:'var(--text-muted)'}}>
                Share the code to invite others
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{background:'#63ffda'}}/>
            <span className="text-xs" style={{color:'var(--text-muted)'}}>live</span>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1" style={{scrollBehavior:'smooth'}}>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center animate-fade-up">
              <div className="text-4xl mb-3 animate-float">💬</div>
              <p className="font-syne font-semibold" style={{color:'var(--text-muted)'}}>No messages yet</p>
              <p className="text-xs mt-1" style={{color:'var(--text-muted)'}}>Be the first to say something!</p>
            </div>
          )}

          {Object.entries(groupedMessages).map(([date, msgs]) => (
            <div key={date}>
              {/* Date separator */}
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px" style={{background:'var(--border)'}}/>
                <span className="text-xs px-2 py-0.5 rounded-full" style={{color:'var(--text-muted)',background:'var(--surface2)',border:'1px solid var(--border)'}}>
                  {getDateLabel(date)}
                </span>
                <div className="flex-1 h-px" style={{background:'var(--border)'}}/>
              </div>

              {msgs.map((msg, i) => {
                const isSelf = msg.username === username
                const prevMsg = i > 0 ? msgs[i - 1] : null
                const showAvatar = !prevMsg || prevMsg.username !== msg.username

                return (
                  <div key={msg.id} className={`flex gap-2 mb-1 animate-slide-in ${isSelf ? 'flex-row-reverse' : 'flex-row'}`}
                    style={{animationDelay: '0ms'}}>

                    {/* Avatar */}
                    {!isSelf && (
                      <div className="w-7 h-7 shrink-0 mt-auto">
                        {showAvatar ? (
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-syne"
                            style={{background: avatarColor(msg.username), color: 'white'}}>
                            {msg.username[0].toUpperCase()}
                          </div>
                        ) : <div className="w-7"/>}
                      </div>
                    )}

                    <div className={`flex flex-col max-w-[70%] ${isSelf ? 'items-end' : 'items-start'}`}>
                      {showAvatar && !isSelf && (
                        <span className="text-xs mb-1 ml-1 font-medium" style={{color:'var(--text-muted)'}}>
                          {msg.username}
                        </span>
                      )}

                      {msg.type === 'image' ? (
                        <div className={`overflow-hidden rounded-2xl ${isSelf ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
                          style={{border:'1px solid var(--border)',maxWidth:'240px'}}>
                          <img src={msg.content} alt="shared" className="block w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
                            style={{maxHeight:'300px',objectFit:'cover'}}
                            onClick={() => window.open(msg.content, '_blank')}
                          />
                        </div>
                      ) : (
                        <div className={`px-4 py-2 text-sm leading-relaxed ${isSelf ? 'bubble-sent text-white' : 'bubble-received'}`}
                          style={!isSelf ? {color:'var(--text)'} : {}}>
                          {msg.content}
                        </div>
                      )}

                      <span className="text-xs mt-1 mx-1" style={{color:'var(--text-muted)'}}>
                        {formatTime(msg.created_at)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          <div ref={bottomRef}/>
        </div>

        {/* Input bar */}
        <div className="shrink-0 px-3 py-3" style={{background:'var(--surface)',borderTop:'1px solid var(--border)'}}>
          <div className="flex items-end gap-2 max-w-3xl mx-auto">

            {/* Image upload */}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload}/>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              style={{background:'var(--surface2)',border:'1px solid var(--border)',color:'var(--text-muted)'}}>
              {uploading ? (
                <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
              )}
            </button>

            {/* Text input */}
            <div className="flex-1 relative">
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendMessage(text)
                  }
                }}
                placeholder="Type a message…"
                rows={1}
                className="input-glow w-full px-4 py-2.5 rounded-xl text-sm resize-none transition-all"
                style={{
                  background:'var(--surface2)',
                  border:'1px solid var(--border)',
                  color:'var(--text)',
                  maxHeight:'120px',
                  lineHeight:'1.5',
                }}
              />
            </div>

            {/* Send button */}
            <button
              onClick={() => sendMessage(text)}
              disabled={!text.trim()}
              className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-30"
              style={{background:'linear-gradient(135deg,#6c63ff,#8b7fff)',color:'white',boxShadow: text.trim() ? '0 4px 15px rgba(108,99,255,0.4)' : 'none'}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
