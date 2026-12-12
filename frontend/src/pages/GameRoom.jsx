
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ChevronRight, CircleHelp, Copy, Crown, Gamepad2, MessageCircle, RotateCcw, Send, ShieldCheck, Sparkles, Swords, Users, Wifi, X, Mic, MicOff, Lock, Trophy } from 'lucide-react'
import Brand from '../components/Brand'
import { api, CONTROL_RE } from '../lib/api'
import { playChatSound, playVictorySound, getLineCount } from '../lib/game'


// Place matching image and audio files in frontend/public/emojis and frontend/public/sounds.
// Change these paths to match the filenames you add to those folders.
const EMOJI_OPTIONS = [
  { emoji: '👋', label: 'Wave', image: '/emojis/cry.png', soundFile: '/sounds/wave.mp3' },
  { emoji: '😀', label: 'Smile', image: '/emojis/one.png', soundFile: '/sounds/smile.mp3' },
  { emoji: '😂', label: 'Laugh', image: '/emojis/laugh.png', soundFile: '/sounds/laugh.mp3' },
  { emoji: '😍', label: 'Love', image: '/emojis/kiss.png', soundFile: '/sounds/love.mp3' },
  { emoji: '🔥', label: 'Fire', image: '/emojis/kiss2.png', soundFile: '/sounds/fire.mp3' },
  { emoji: '👏', label: 'Clap', image: '/emojis/rose.png', soundFile: '/sounds/clap.mp3' },
  { emoji: '😎', label: 'Cool', image: '/emojis/shake.png', soundFile: '/sounds/cool.mp3' },
  { emoji: '😮', label: 'Wow', image: '/emojis/sorry.png', soundFile: '/sounds/wow.mp3' },
  { emoji: '💪', label: 'Strong', image: '/emojis/thought.png', soundFile: '/sounds/strong.mp3' },
  { emoji: '🎉', label: 'Celebrate', image: '/emojis/angry.png', soundFile: '/sounds/celebrate.mp3' },
  { emoji: '🍀', label: 'Lucky', image: '/emojis/fight.png', soundFile: '/sounds/lucky.mp3' },
  { emoji: '❤️', label: 'Heart', image: '/emojis/heart.png', soundFile: '/sounds/heart.mp3' },
]

function playCustomEmojiSound(soundFile, volume = 0.45) {
  if (!soundFile || volume <= 0) return
  const audio = new Audio(soundFile)
  audio.volume = Math.max(0, Math.min(1, volume))
  audio.play().catch(error => {
    console.warn(`Could not play emoji sound: ${soundFile}`, error)
  })
}

function GameRoom() {
  const { code } = useParams()
  const navigate = useNavigate()

  const session = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(`bingo:${code}`) || 'null')
    } catch {
      return null
    }
  }, [code])

  const [room, setRoom] = useState(null)
  const [marked, setMarked] = useState(new Set())
  const [playersCount, setPlayersCount] = useState(0)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [toast, setToast] = useState('')
  const [chatOpen, setChatOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [messageNotice, setMessageNotice] = useState(null)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState('Voice off')
  const [remoteVoice, setRemoteVoice] = useState(false)
  const [soundSettings, setSoundSettings] = useState(false)
  const [rematchBusy, setRematchBusy] = useState(false)
  const [resultDismissed, setResultDismissed] = useState(false)

  const previousGameStatusRef = useRef(null)

  const [soundPrefs, setSoundPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bingoSoundPrefs') || '{"volume":0.45,"muted":false,"sounds":{}}')
    } catch {
      return { volume: 0.45, muted: false, sounds: {} }
    }
  })

  const socketRef = useRef(null)
  const localStreamRef = useRef(null)
  const peerRef = useRef(null)
  const remoteAudioRef = useRef(null)
  const voiceOfferRef = useRef(null)
  const pendingIceRef = useRef([])
  const opponentVoiceReadyRef = useRef(false)
  const chatEndRef = useRef(null)
  const chatPanelRef = useRef(null)
  const chatOpenRef = useRef(false)
  const soundPrefsRef = useRef(soundPrefs)

  useEffect(() => {
    soundPrefsRef.current = soundPrefs
  }, [soundPrefs])

  const player = session?.player
  const ownGrid = player === 'player1' ? room?.player1_grid : room?.player2_grid
  const myName = player === 'player1' ? room?.player1 : room?.player2
  const opponentName = player === 'player1' ? room?.player2 : room?.player1
  const lineCount = ownGrid ? getLineCount(ownGrid, marked) : 0
  const myTurn = room?.current_turn === player

  useEffect(() => {
    if (!session) {
      navigate('/')
      return
    }

    const authToken = localStorage.getItem('bingoToken')

    if (!authToken) {
      navigate('/login')
      return
    }

    let alive = true
    let previousPlayers = 0

    api(`/api/rooms/${code}/`)
      .then(data => {
        if (alive) {
          setRoom(data)
          setMarked(new Set(data.marked_numbers || []))
          setPlayersCount(data.players_count)
        }
      })
      .catch(err => setError(err.message))

    const protocol = location.protocol === 'https:' ? 'wss' : 'ws'

    const socket = new WebSocket(
      `${(import.meta.env.VITE_WS_BASE_URL || `${protocol}://${location.host}`).replace(/\/$/, '')}/ws/bingo/${code}/?player=${encodeURIComponent(player)}&token=${encodeURIComponent(authToken)}`
    )

    socketRef.current = socket

    const sendSignal = payload => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ action: 'voice_signal', ...payload }))
      }
    }

    const createPeer = () => {
      if (peerRef.current) return peerRef.current

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      })

      peerRef.current = pc

      localStreamRef.current?.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current)
      })

      pc.onicecandidate = event => {
        if (event.candidate) {
          sendSignal({
            signal_type: 'ice',
            signal: event.candidate
          })
        }
      }

      pc.ontrack = event => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0]
          remoteAudioRef.current.play().catch(() => {})
        }

        setRemoteVoice(true)
        setVoiceStatus('Connected')
      }

      pc.onconnectionstatechange = () => {
        if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
          setRemoteVoice(false)

          if (pc.connectionState === 'failed') {
            setVoiceStatus('Connection failed')
          }
        }
      }

      return pc
    }

    const makeOffer = async () => {
      if (
        !localStreamRef.current ||
        !opponentVoiceReadyRef.current ||
        player !== 'player1' ||
        peerRef.current ||
        socket.readyState !== WebSocket.OPEN
      ) {
        return
      }

      try {
        const pc = createPeer()
        const offer = await pc.createOffer()

        await pc.setLocalDescription(offer)

        sendSignal({
          signal_type: 'offer',
          signal: offer
        })

        setVoiceStatus('Calling opponent…')
      } catch {
        setVoiceStatus('Could not start voice chat')
      }
    }

    voiceOfferRef.current = makeOffer

    socket.onopen = () => {
      setConnected(true)

      if (localStreamRef.current) {
        socket.send(JSON.stringify({
          action: 'voice_ready',
          ready: true
        }))
      }
    }

    socket.onclose = () => {
      setConnected(false)
      setVoiceStatus('Voice disconnected')
    }

    socket.onerror = () => setConnected(false)

    socket.onmessage = async event => {
      let data
      try {
        data = JSON.parse(event.data)
      } catch {
        return
      }

      if (data.action === 'room_state') {
        setPlayersCount(data.players_count)
        setMarked(new Set(data.marked_numbers || []))

        setRoom(prev =>
          prev
            ? {
                ...prev,
                status: data.status,
                current_turn: data.current_turn,
                winner: data.winner
              }
            : prev
        )
      }

      if (data.action === 'players_count') {
        setPlayersCount(data.count)

        if (data.count > previousPlayers && data.count === 2) {
          setToast('Your opponent joined the room!')
        }

        previousPlayers = data.count

        api(`/api/rooms/${code}/`)
          .then(next => {
            setRoom(next)
            setMarked(new Set(next.marked_numbers || []))
          })
          .catch(() => {})

        if (data.count === 2 && player === 'player1' && localStreamRef.current) {
          makeOffer()
        }
      }

      if (data.action === 'mark_number') {
        setMarked(new Set(data.marked_numbers || []))

        setRoom(prev =>
          prev
            ? { ...prev, current_turn: data.current_turn }
            : prev
        )

        if (data.player !== player) {
          setToast('Opponent made a move. Your turn!')
        }
      }

      if (data.action === 'bingo_result') {
        setRoom(prev =>
          prev
            ? { ...prev, status: 'finished', winner: data.winner }
            : prev
        )

        setToast(
          data.winner === player
            ? '🎉 You won the match!'
            : 'Match finished. Better luck next time!'
        )
      }

      if (data.action === 'reset_game') {
        api(`/api/rooms/${code}/rematch/`)
          .then(next => {
            setRoom(next)
            setMarked(new Set(next.marked_numbers || []))
            setToast('A new round has started!')
          })
          .catch(() => {})
      }

      // Incoming chat messages: notify only when the chat is not currently visible.
      if (data.action === 'chat') {
        setMessages(prev => [...prev, data])

        if (data.player !== player) {
          const desktopChatVisible =
            typeof window !== 'undefined' &&
            window.matchMedia('(min-width: 1024px)').matches

          if (!chatOpenRef.current && !desktopChatVisible) {
            setUnreadCount(count => count + 1)
            setMessageNotice({
              id: Date.now(),
              name: data.player_name,
              message: data.message
            })
          }

          const incomingEmoji = EMOJI_OPTIONS.find(option => option.emoji === data.message)
          const prefs = soundPrefsRef.current
          if (incomingEmoji) {
            if (!prefs.muted) {
              playCustomEmojiSound(incomingEmoji.soundFile, prefs.volume ?? 0.45)
            }
          } else {
            playChatSound(data.message, true)
          }
        }
      }

      if (data.action === 'error') {
        setToast(data.message)
      }

      if (data.action === 'voice_ready' && data.player !== player) {
        opponentVoiceReadyRef.current = !!data.ready

        if (data.ready && player === 'player1' && localStreamRef.current) {
          makeOffer()
        }

        if (!data.ready) {
          peerRef.current?.close()
          peerRef.current = null

          setRemoteVoice(false)
          setVoiceStatus('Opponent microphone off')
        }
      }

      if (
        data.action === 'voice_signal' &&
        data.player !== player &&
        localStreamRef.current
      ) {
        try {
          const pc = createPeer()

          if (data.signal_type === 'offer') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(data.signal)
            )

            for (const candidate of pendingIceRef.current.splice(0)) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate))
            }

            const answer = await pc.createAnswer()

            await pc.setLocalDescription(answer)

            sendSignal({
              signal_type: 'answer',
              signal: answer
            })

            setVoiceStatus('Connecting…')
          } else if (data.signal_type === 'answer') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(data.signal)
            )

            for (const candidate of pendingIceRef.current.splice(0)) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate))
            }

            setVoiceStatus('Connecting…')
          } else if (data.signal_type === 'ice' && data.signal) {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(
                new RTCIceCandidate(data.signal)
              )
            } else {
              pendingIceRef.current.push(data.signal)
            }
          }
        } catch {
          setVoiceStatus('Voice connection error')
        }
      }
    }

    return () => {
      alive = false
      socket.close()

      peerRef.current?.close()
      peerRef.current = null

      localStreamRef.current?.getTracks().forEach(track => track.stop())
      localStreamRef.current = null
    }
  }, [code, player, navigate])

  useEffect(() => {
    chatOpenRef.current = chatOpen
  }, [chatOpen])

  useEffect(() => {
    if (room?.status !== 'playing') {
      setChatOpen(false)
      setMessageNotice(null)
      setUnreadCount(0)
    }
  }, [room?.status])

  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      })
    }
  }, [chatOpen, messages])

  // Automatically dismiss message notification after 5 seconds
  useEffect(() => {
    if (!messageNotice) return

    const timer = setTimeout(() => {
      setMessageNotice(null)
    }, 5000)

    return () => clearTimeout(timer)
  }, [messageNotice])

  useEffect(() => {
    if (!toast) return

    const id = setTimeout(() => setToast(''), 2600)

    return () => clearTimeout(id)
  }, [toast])

  useEffect(() => {
    if (
      room?.status === 'finished' &&
      previousGameStatusRef.current !== 'finished'
    ) {
      setResultDismissed(false)
      playVictorySound(room.winner === player)
    }

    previousGameStatusRef.current = room?.status || null
  }, [room?.status, room?.winner, player])

  function openChat() {
    setChatOpen(true)
    setUnreadCount(0)
    setMessageNotice(null)

    requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      })
    })
  }

  function updateSoundPrefs(next) {
    setSoundPrefs(next)
    try {
      localStorage.setItem('bingoSoundPrefs', JSON.stringify(next))
    } catch {
      // Keep the current settings for this session if storage is unavailable.
    }
  }

  function send(payload) {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload))
    } else {
      setToast('Reconnecting…')
    }
  }

  function pickNumber(number) {
    if (!myTurn || marked.has(number) || room?.status !== 'playing') return

    send({
      action: 'mark_number',
      number
    })
  }

  function sendChat(e) {
    e.preventDefault()
    sendChatText(message)
  }

  function sendChatText(text) {
    const clean = String(text || '').trim()

    if (!clean) return

    if (clean.length > 240 || CONTROL_RE.test(clean)) {
      setToast('Please enter a valid message.')
      return
    }

    if (/(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|co|in|xyz|ly|me)\b)/i.test(clean)) {
      setToast('Links are not allowed in game chat.')
      return
    }

    send({
      action: 'chat',
      message: clean
    })

    setMessage('')
    const selectedEmoji = EMOJI_OPTIONS.find(option => option.emoji === clean)
    if (selectedEmoji) {
      if (!soundPrefs.muted) {
        playCustomEmojiSound(selectedEmoji.soundFile, soundPrefs.volume ?? 0.45)
      }
    } else {
      playChatSound(clean, false)
    }
  }

  function sendEmoji(emoji) {
    sendChatText(emoji)
  }

  function previewEmojiSound(option) {
    if (!soundPrefs.muted) {
      playCustomEmojiSound(option.soundFile, soundPrefs.volume ?? 0.45)
    }
  }

  async function toggleVoice() {
    if (voiceEnabled) {
      localStreamRef.current?.getTracks().forEach(track => track.stop())
      localStreamRef.current = null

      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({
          action: 'voice_ready',
          ready: false
        }))
      }

      peerRef.current?.close()
      peerRef.current = null

      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = null
      }

      setVoiceEnabled(false)
      setRemoteVoice(false)
      setVoiceStatus('Voice off')
      setToast('Voice chat turned off')

      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      })

      localStreamRef.current = stream

      setVoiceEnabled(true)
      setVoiceStatus('Waiting for opponent…')
      setToast('Microphone enabled')

      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({
          action: 'voice_ready',
          ready: true
        }))
      }

      if (player === 'player1' && opponentVoiceReadyRef.current) {
        voiceOfferRef.current?.()
      }
    } catch (err) {
      setVoiceStatus('Microphone unavailable')

      setToast(
        err.name === 'NotAllowedError'
          ? 'Allow microphone access in your browser.'
          : 'Could not access your microphone.'
      )
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setToast('Room code copied!')
    } catch {
      setToast(`Room code: ${code}`)
    }
  }

  async function playAgain() {
    setRematchBusy(true)

    try {
      const data = await api(`/api/rooms/${code}/rematch/`)

      setResultDismissed(false)
      setRoom(data)
      setMarked(new Set(data.marked_numbers || []))
      setToast('New round started!')
    } catch (err) {
      setToast(err.message)
    } finally {
      setRematchBusy(false)
    }
  }

  if (!session) return null

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-400">
            <CircleHelp size={28} />
          </div>

          <h2 className="text-xl font-bold">Unable to load the game</h2>
          <p className="mt-2 text-sm text-slate-400">{error}</p>

          <button
            onClick={() => navigate('/')}
            className="mt-6 rounded-xl bg-[#7048ff] px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            Back to games
          </button>
        </div>
      </div>
    )
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-[#7048ff]" />
        <p className="text-sm text-slate-400">Loading your game…</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#080914] text-white">
     <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0d0d1c]/95 backdrop-blur-xl">
  <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">

    {/* Logo */}
    <div className="min-w-0 shrink">
      <Brand />
    </div>

    {/* Header Actions */}
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">

      {/* Room Code */}
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 sm:px-3 sm:py-2.5">
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />

        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
          <span className="hidden text-[10px] font-semibold tracking-wider text-slate-500 sm:inline">
            ROOM
          </span>
          <strong className="text-xs tracking-widest text-white sm:text-sm">
            {code}
          </strong>
        </div>

        <button
          onClick={copyCode}
          title="Copy room code"
          aria-label="Copy room code"
          className="ml-0.5 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white sm:ml-1"
        >
          <Copy size={14} />
        </button>
      </div>

      {/* Chat */}
      {room.status === 'playing' && (
        <button
          onClick={() => chatOpen ? setChatOpen(false) : openChat()}
          aria-label="Open chat"
          className="relative flex h-10 items-center justify-center gap-2 rounded-xl bg-[#7048ff] px-3 text-sm font-semibold text-white transition hover:bg-violet-500 sm:h-11 sm:px-4"
        >
          <MessageCircle size={17} />
          <span className="hidden sm:inline">Chat</span>

          {unreadCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#7048ff]">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Leave */}
      <Link
        to="/"
        className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 text-sm font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.05] hover:text-white sm:h-11 sm:px-4"
      >
        <ArrowLeft size={16} />
        <span className="hidden sm:inline">Leave</span>
      </Link>

    </div>
  </div>
</header>

      <main className={`mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:py-8 ${room.status === 'playing' ? 'lg:grid-cols-[minmax(0,1fr)_350px]' : 'grid-cols-1'}`}>
        <section className="min-w-0">
          {/* <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-[#a995ff]">
                Friendly match · Classic bingo
              </p>

              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Game <span className="text-[#967cff]">on.</span>
              </h1>

              <p className="mt-2 text-sm text-slate-400">
                Complete five lines before your opponent.
              </p>
            </div>

            <div className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold ${connected ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'border-amber-400/20 bg-amber-400/10 text-amber-300'}`}>
              <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
              {connected ? 'Connected' : 'Connecting'}
            </div>
          </div> */}

          <div className="mb-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
            <div className={`flex min-w-0 items-center gap-3 rounded-2xl border p-3 sm:p-4 ${myTurn ? 'border-[#7048ff]/70 bg-[#7048ff]/10 shadow-[0_0_30px_rgba(112,72,255,0.12)]' : 'border-white/10 bg-white/[0.04]'}`}>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7048ff] text-lg font-black">
                {(myName || session.name || 'Y').charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500">YOU</p>
                <p className="truncate text-sm font-bold sm:text-base">{myName || session.name}</p>

                {myTurn && (
                  <span className="mt-1 inline-block rounded-full bg-[#7048ff] px-2 py-0.5 text-[9px] font-bold tracking-wider">
                    YOUR TURN
                  </span>
                )}
              </div>
            </div>

            <span className="text-xs font-black tracking-widest text-slate-600">VS</span>

            <div className={`flex min-w-0 items-center justify-end gap-3 rounded-2xl border p-3 text-right sm:p-4 ${room.current_turn && !myTurn ? 'border-rose-400/50 bg-rose-400/[0.06]' : 'border-white/10 bg-white/[0.04]'}`}>
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500">OPPONENT</p>
                <p className="truncate text-sm font-bold sm:text-base">{opponentName || 'Waiting for player'}</p>

                {room.current_turn && !myTurn && (
                  <span className="mt-1 inline-block rounded-full bg-rose-500/20 px-2 py-0.5 text-[9px] font-bold tracking-wider text-rose-300">
                    THEIR TURN
                  </span>
                )}
              </div>

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-lg font-black">
                {(opponentName || '…').charAt(0).toUpperCase()}
              </div>
            </div>
          </div>

          {room.status === 'waiting' ? (
            <div className="rounded-3xl border border-[#7048ff]/30 bg-gradient-to-br from-[#7048ff]/15 via-[#151329] to-slate-900 p-7 text-center sm:p-12">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7048ff]/20 text-[#b5a4ff]">
                <Users size={30} />
              </div>

              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#a995ff]">Room created</p>
              <h2 className="mt-2 text-2xl font-black sm:text-3xl">Your game is ready!</h2>

              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">
                Share this room code with a friend. Your match will begin as soon as they join.
              </p>

              <div className="mx-auto mt-7 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <strong className="pl-3 text-2xl tracking-[0.3em]">{code}</strong>

                <button
                  onClick={copyCode}
                  className="flex items-center gap-2 rounded-xl bg-[#7048ff] px-4 py-3 text-sm font-bold hover:bg-violet-500"
                >
                  <Copy size={15} /> Copy
                </button>
              </div>

              <p className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-slate-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Waiting for opponent…
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-3xl border border-white/10 bg-[#111120] p-4 shadow-2xl sm:p-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold sm:text-xl">Your bingo card</h2>
                    <p className="mt-1 text-xs text-slate-500">Choose a number when it’s your turn.</p>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                    <div>
                      <p className="text-[9px] font-bold tracking-widest text-slate-500">LINES</p>
                      <p className="text-xl font-black">
                        {Math.min(lineCount, 5)}
                        <span className="text-sm text-slate-500">/5</span>
                      </p>
                    </div>

                    <div className="h-2 w-20 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#7048ff] transition-all"
                        style={{ width: `${Math.min(lineCount, 5) * 20}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mb-3 grid grid-cols-5 gap-2">
                  {'BINGO'.split('').map((letter, i) => (
                    <div
                      key={letter}
                      className={`py-2 text-center text-lg font-black ${i < Math.min(lineCount, 5) ? 'text-[#b5a4ff]' : 'text-slate-600'}`}
                    >
                      {letter}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-2 sm:gap-3">
                  {ownGrid?.flat().map((number, i) => (
                    <button
                      key={`${number}-${i}`}
                      onClick={() => pickNumber(number)}
                      disabled={!myTurn || marked.has(number) || room.status !== 'playing'}
                      className={`relative aspect-square rounded-xl border text-base font-extrabold transition duration-150 sm:rounded-2xl sm:text-xl ${marked.has(number) ? 'border-[#7048ff] bg-[#7048ff] text-white shadow-[0_5px_20px_rgba(112,72,255,0.3)]' : myTurn && room.status === 'playing' ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:-translate-y-0.5 hover:border-[#967cff] hover:bg-[#7048ff]/15' : 'border-white/[0.06] bg-white/[0.025] text-slate-500'} disabled:cursor-not-allowed`}
                    >
                      {number}

                      {marked.has(number) && (
                        <Check className="absolute right-1 top-1 h-3 w-3 sm:right-2 sm:top-2 sm:h-4 sm:w-4" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-white/[0.03] px-3 py-3 text-center text-xs text-slate-400">
                  {room.status === 'finished' ? (
                    <>
                      <Trophy size={15} className="text-[#a995ff]" />
                      Match complete
                    </>
                  ) : myTurn ? (
                    <>
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      It’s your move — pick any unmarked number
                    </>
                  ) : (
                    <>Opponent is choosing. Hang tight…</>
                  )}
                </div>

                {room.status === 'playing' && lineCount >= 5 && (
                  <button
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7048ff] to-[#967cff] px-5 py-4 font-black shadow-lg shadow-[#7048ff]/20 transition hover:brightness-110"
                    onClick={() => send({ action: 'call_bingo' })}
                  >
                    CALL BINGO! <Trophy size={18} />
                  </button>
                )}
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.025] p-4 text-xs leading-5 text-slate-500">
                <CircleHelp size={16} className="mt-0.5 shrink-0 text-[#a995ff]" />
                <span>Mark numbers to complete rows, columns, or diagonals. The first player to complete five lines wins.</span>
              </div>
            </>
          )}
        </section>

        {room.status === 'playing' && (
        <aside
          ref={chatPanelRef}
          className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-white/10 bg-[#10101f] shadow-2xl transition-transform duration-300 lg:sticky lg:top-24 lg:z-10 lg:h-[calc(100vh-7rem)] lg:max-w-none lg:rounded-3xl lg:border lg:shadow-none ${chatOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}
        >
          <div className="flex items-center gap-3 border-b border-white/10 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7048ff]/20 text-[#b5a4ff]">
              <MessageCircle size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-bold">Match chat</h2>
              <p className="text-[11px] text-slate-500">{playersCount}/2 players in room</p>
            </div>

            <span className="h-2 w-2 rounded-full bg-emerald-400" />

            <button
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat"
            >
              <X size={18} />
            </button>
          </div>

          <div className="border-b border-white/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={toggleVoice}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-bold transition ${voiceEnabled ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30' : 'bg-[#7048ff] text-white hover:bg-violet-500'}`}
              >
                {voiceEnabled ? <Mic size={15} /> : <MicOff size={15} />}
                {voiceEnabled ? 'Voice enabled' : 'Start voice chat'}
              </button>

              <span className={`max-w-[115px] text-right text-[10px] ${remoteVoice ? 'text-emerald-300' : 'text-slate-500'}`}>
                {remoteVoice ? 'Opponent connected' : voiceStatus}
              </span>

              <audio ref={remoteAudioRef} autoPlay playsInline />
            </div>
          </div>

          <div className="border-b border-white/10">
            <button
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold text-slate-300 hover:bg-white/[0.03]"
              onClick={() => setSoundSettings(v => !v)}
            >
              ♫ Emoji sound settings
              <span className="text-lg text-[#a995ff]">{soundSettings ? '−' : '+'}</span>
            </button>

            {soundSettings && (
              <div className="space-y-3 px-4 pb-4">
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    className="accent-[#7048ff]"
                    checked={!!soundPrefs.muted}
                    onChange={e => updateSoundPrefs({
                      ...soundPrefs,
                      muted: e.target.checked
                    })}
                  />
                  Mute emoji sounds
                </label>

                <label className="block text-xs text-slate-400">
                  Volume
                  <strong className="float-right text-white">
                    {Math.round((soundPrefs.volume ?? 0.45) * 100)}%
                  </strong>

                  <input
                    className="mt-2 w-full accent-[#7048ff]"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={soundPrefs.volume ?? 0.45}
                    onChange={e => updateSoundPrefs({
                      ...soundPrefs,
                      volume: Number(e.target.value)
                    })}
                  />
                </label>

                <p className="text-[10px] leading-4 text-slate-500">
                  Each emoji uses the matching MP3 file from your public/sounds folder.
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {EMOJI_OPTIONS.map(option => (
                    <div
                      key={option.emoji}
                      className="flex min-w-0 items-center gap-2 rounded-lg bg-white/[0.04] p-2"
                    >
                      <img
                        src={option.image}
                        alt={option.label}
                        className="h-8 w-8 shrink-0 object-contain"
                        onError={event => { event.currentTarget.style.opacity = '0.25' }}
                      />
                      <span className="min-w-0 flex-1 truncate text-[10px] text-slate-300">
                        {option.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => previewEmojiSound(option)}
                        title={`Preview ${option.label} sound`}
                        className="rounded-md px-2 py-1 text-xs text-[#a995ff] hover:bg-white/10"
                      >
                        ▶
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="m-auto py-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7048ff]/15 text-[#a995ff]">
                  <MessageCircle size={22} />
                </div>

                <strong className="text-sm">Break the ice</strong>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Send a quick reaction or chat while you play.
                </p>

                <img
                  src="/emojis/wave.png"
                  alt="Wave"
                  className="mx-auto mt-3 h-10 w-10 object-contain"
                />
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`mb-3 flex ${m.player === player ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.player === player ? 'rounded-br-md bg-[#7048ff] text-white' : 'rounded-bl-md bg-white/[0.06] text-slate-200'}`}>
                    <small className={`block text-[10px] ${m.player === player ? 'text-white/60' : 'text-slate-500'}`}>
                      {m.player === player ? 'You' : m.player_name}
                    </small>

                    {EMOJI_OPTIONS.some(option => option.emoji === m.message) ? (
                      <img
                        src={EMOJI_OPTIONS.find(option => option.emoji === m.message).image}
                        alt={EMOJI_OPTIONS.find(option => option.emoji === m.message).label}
                        className="mt-1 h-14 w-14 object-contain"
                        onError={event => { event.currentTarget.style.opacity = '0.25' }}
                      />
                    ) : (
                      <p className="mt-1 break-words text-sm">{m.message}</p>
                    )}
                  </div>
                </div>
              ))
            )}

            <div ref={chatEndRef} />
          </div>

          <div className="border-t border-white/10 p-3">
            <div className="mb-3 grid grid-cols-6 gap-1">
              {EMOJI_OPTIONS.map(option => (
                <button
                  type="button"
                  key={option.emoji}
                  onClick={() => sendEmoji(option.emoji)}
                  title={`Send ${option.label}`}
                  className="flex items-center justify-center rounded-lg p-1.5 transition hover:scale-110 hover:bg-[#7048ff]/20"
                >
                  <img
                    src={option.image}
                    alt={option.label}
                    className="h-8 w-8 object-contain"
                    onError={event => { event.currentTarget.style.opacity = '0.25' }}
                  />
                </button>
              ))}
            </div>

            <form className="flex items-center gap-2" onSubmit={sendChat}>
              <input
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#7048ff]"
                value={message}
                onChange={e => setMessage(e.target.value.slice(0, 240))}
                placeholder="Type a message…"
                maxLength="240"
                aria-label="Chat message"
              />

              <button
                type="submit"
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7048ff] text-white transition hover:bg-violet-500"
              >
                <Send size={16} />
              </button>
            </form>

            <p className="mt-2 text-center text-[10px] text-slate-600">
              Tap an emoji to send it with a sound.
            </p>
          </div>
        </aside>
        )}
      </main>

      {/* Floating incoming message notification */}
      {room.status === 'playing' && messageNotice && !chatOpen && (
        <div className="fixed bottom-5 right-5 z-[60] w-[calc(100%-2.5rem)] max-w-sm animate-in slide-in-from-right-5 fade-in duration-300">
          <div className="relative overflow-hidden rounded-2xl border border-[#967cff]/30 bg-[#151426]/95 shadow-2xl shadow-black/50 backdrop-blur-xl">
            <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-[#7048ff] to-cyan-400" />

            <button
              type="button"
              onClick={openChat}
              className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-white/[0.04]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7048ff]/20 text-[#b5a4ff]">
                <MessageCircle size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <strong className="truncate text-sm text-white">
                    {messageNotice.name}
                  </strong>

                  <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    NEW MESSAGE
                  </span>
                </div>

                {EMOJI_OPTIONS.some(option => option.emoji === messageNotice.message) ? (
                  <img
                    src={EMOJI_OPTIONS.find(option => option.emoji === messageNotice.message).image}
                    alt="Emoji message"
                    className="mt-1 h-8 w-8 object-contain"
                  />
                ) : (
                  <p className="mt-1 truncate text-sm text-slate-400">
                    {messageNotice.message}
                  </p>
                )}

                <span className="mt-2 block text-[10px] font-bold text-[#b5a4ff]">
                  CLICK TO REPLY →
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMessageNotice(null)}
              className="absolute right-2 top-2 rounded-lg p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {room.status === 'finished' && !resultDismissed && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
          <div className="relative my-auto w-full max-w-md overflow-hidden rounded-[2rem] border border-[#967cff]/30 bg-[#111120] p-7 text-center shadow-[0_0_80px_rgba(112,72,255,0.2)] sm:p-9">
            <button
              className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white"
              onClick={() => setResultDismissed(true)}
              aria-label="Close result"
            >
              <X size={18} />
            </button>

            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-[#7048ff]/15 text-[#b5a4ff] shadow-[0_0_40px_rgba(112,72,255,0.18)]">
              <Trophy size={42} />
            </div>

            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#a995ff]">
              Classic bingo · Match complete
            </p>

            <h2 className="mt-3 text-3xl font-black sm:text-4xl">
              {room.winner === player ? 'BINGO! YOU WON!' : 'NICE TRY!'}
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-400">
              {room.winner === player
                ? 'An amazing game. You outplayed your opponent!'
                : 'Your opponent takes this round. Ready for a comeback?'}
            </p>

            <div className="mt-7 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#7048ff] text-lg font-black">
                {(room.winner === player
                  ? (myName || session.name)
                  : (opponentName || 'Opponent')
                ).charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                <small className="text-[10px] font-bold tracking-widest text-slate-500">
                  WINNER
                </small>

                <strong className="block truncate">
                  {room.winner === player
                    ? (myName || session.name)
                    : (opponentName || 'Opponent')}
                </strong>
              </div>

              <Crown size={20} className="text-amber-300" />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                onClick={playAgain}
                disabled={rematchBusy}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#7048ff] px-4 py-3.5 text-sm font-bold transition hover:bg-violet-500 disabled:opacity-50"
              >
                <RotateCcw size={16} />
                {rematchBusy ? 'Starting…' : 'Play again'}
              </button>

              <button
                onClick={() => navigate('/')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.06]"
              >
                Back to games <ArrowRight size={16} />
              </button>
            </div>

            <p className="mt-6 text-xs text-slate-600">
              <Sparkles size={12} className="mr-1 inline text-[#a995ff]" />
              {room.winner === player
                ? 'Victory looks good on you!'
                : 'Every champion has a comeback story.'}
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[80] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-[#1b1b2d] px-4 py-3 text-sm text-white shadow-2xl">
          <span>{toast}</span>

          <button
            onClick={() => setToast('')}
            className="text-slate-400 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

export default GameRoom
