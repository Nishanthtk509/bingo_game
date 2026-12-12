
import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  MessageCircle,
  Sparkles,
  Users,
  Wifi,
  LockKeyhole,
  Gamepad2,
  Zap,
  Trophy,
  ShieldCheck
} from 'lucide-react'

import Brand from '../components/Brand'
import { api, PLAYER_NAME_RE, ROOM_CODE_RE } from '../lib/api'

function RoomSetup() {
  const navigate = useNavigate()

  const [name, setName] = useState(
    localStorage.getItem('bingoUsername') || ''
  )
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('create')

  useEffect(() => {
    if (!localStorage.getItem('bingoToken')) {
      navigate('/login', { replace: true })
    }
  }, [navigate])

  async function submit(e) {
    e.preventDefault()
    setError('')

    const playerName = name.trim()
    const roomCode = code.trim().toUpperCase()

    if (!PLAYER_NAME_RE.test(playerName)) {
      setError(
        'Player name must be 2–30 characters and use letters, numbers, spaces, dots, apostrophes or hyphens.'
      )
      return
    }

    if (mode === 'join' && !ROOM_CODE_RE.test(roomCode)) {
      setError('Room code must contain exactly 6 letters or numbers.')
      return
    }

    setBusy(true)

    try {
      const payload =
        mode === 'create'
          ? await api('/api/rooms/create/', {
              method: 'POST',
              body: JSON.stringify({
                player_name: playerName
              })
            })
          : await api('/api/rooms/join/', {
              method: 'POST',
              body: JSON.stringify({
                room_code: roomCode,
                player_name: playerName
              })
            })

      localStorage.setItem('bingoUsername', playerName)

      sessionStorage.setItem(
        `bingo:${payload.room.code}`,
        JSON.stringify({
          player: payload.player,
          name: playerName
        })
      )

      navigate(`/room/${payload.room.code}`)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const inputClasses =
    'w-full min-w-0 bg-transparent text-white text-base outline-none placeholder:text-slate-500'

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080d18] text-white">

      {/* Background effects */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-violet-600/10 blur-[130px]" />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '45px 45px'
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 flex h-20 items-center justify-between border-b border-white/10 px-5 sm:px-8 lg:px-12">
        <Brand />

        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-cyan-400/40 hover:bg-cyan-400/10 hover:text-white"
        >
          <ArrowLeft size={16} />
          All games
        </Link>
        
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12 lg:py-12">

       
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(420px,500px)] xl:gap-20">

          {/* Left information panel */}
          <section className="mx-auto w-full max-w-2xl">

           

            {/* Bingo illustration */}
            <div className="relative mx-auto flex h-64 max-w-lg items-center justify-center sm:h-80">

              <div className="absolute h-56 w-56 rounded-full border border-cyan-400/10 sm:h-72 sm:w-72" />
              <div className="absolute h-44 w-44 rounded-full border border-violet-400/10 sm:h-60 sm:w-60" />

              {/* Back card */}
              <div className="absolute left-[18%] top-[22%] flex h-40 w-32 rotate-[-14deg] flex-col justify-between rounded-2xl border border-white/10 bg-slate-800/80 p-4 shadow-2xl sm:h-48 sm:w-36">
                <span className="text-lg font-black text-cyan-300">07</span>
                <span className="text-lg font-black text-slate-400">22</span>
                <span className="text-lg font-black text-violet-300">41</span>
              </div>

              {/* Front card */}
              <div className="relative z-10 flex h-48 w-36 rotate-[8deg] flex-col items-center justify-center rounded-3xl border border-cyan-300/30 bg-gradient-to-br from-slate-800 to-slate-950 shadow-[0_20px_80px_rgba(6,182,212,0.2)] sm:h-56 sm:w-44">
                <div className="mb-2 text-sm font-black tracking-[0.3em] text-cyan-400">
                  BINGO
                </div>

                <div className="text-7xl font-black text-white sm:text-8xl">
                  24
                </div>

                <div className="mt-4 flex gap-2">
                  {[1, 2, 3, 4].map(item => (
                    <span
                      key={item}
                      className="h-2 w-2 rounded-full bg-cyan-400"
                    />
                  ))}
                </div>
              </div>

              {/* Floating icons */}
              <div className="absolute right-[15%] top-[15%] flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-violet-300 shadow-xl">
                <Sparkles size={21} />
              </div>

              <div className="absolute bottom-[12%] right-[12%] flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-500/10 text-amber-300 shadow-xl">
                <Trophy size={21} />
              </div>

              <div className="absolute bottom-[15%] left-[12%] flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-300 shadow-xl">
                <Zap size={20} />
              </div>
            </div>

            {/* Intro */}
            <div className="mt-5 text-center lg:text-left">
                  

              <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                Your next
                <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">
                  {' '}big win{' '}
                </span>
                starts here.
              </h1>

              <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-slate-400 lg:mx-0">
                Create your own game room or join your friends. Pick your
                numbers, enjoy the competition and let the fun begin.
              </p>
            </div>

            {/* Features */}
            <div className="mt-9 grid gap-4 sm:grid-cols-2">

              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <Wifi size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Live multiplayer</h3>
                  <p className="mt-1 text-xs text-slate-400">Play together in real time</p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Chat & voice</h3>
                  <p className="mt-1 text-xs text-slate-400">Stay connected while playing</p>
                </div>
              </div>

            </div>
          </section>

          {/* Right setup panel */}
          
<section className="mx-auto w-full max-w-[500px]">

  <div className="rounded-[28px] border border-white/10 bg-[#111a2a]/95 p-5 shadow-[0_25px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-8">

    {/* Card header */}
    <div className="flex items-center gap-4">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#7048ff]/30 bg-[#7048ff]/15 text-[#a78bff]">
        <Gamepad2 size={27} />
      </div>

      <div>
        <span className="text-[10px] font-bold tracking-[0.25em] text-[#a78bff]">
          GAME LOBBY
        </span>
        <h2 className="mt-1 text-2xl font-black">Ready to play?</h2>
        <p className="mt-1 text-sm text-slate-400">
          Set up your multiplayer session.
        </p>
      </div>
    </div>

    {/* Create / Join tabs */}
    <div className="mt-8 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#080e19] p-1.5">

      <button
        type="button"
        onClick={() => {
          setMode('create')
          setError('')
        }}
        style={mode === 'create' ? { background: '#7048ff' } : {}}
        className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-all ${
          mode === 'create'
            ? 'text-white shadow-lg shadow-[#7048ff]/30'
            : 'text-slate-400 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Sparkles size={17} />
        Create room
      </button>

      <button
        type="button"
        onClick={() => {
          setMode('join')
          setError('')
        }}
        style={mode === 'join' ? { background: '#7048ff' } : {}}
        className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-all ${
          mode === 'join'
            ? 'text-white shadow-lg shadow-[#7048ff]/30'
            : 'text-slate-400 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Users size={17} />
        Join room
      </button>
    </div>

    {/* Form */}
    <form onSubmit={submit} className="mt-8 flex w-full flex-col gap-6">

      {/* Player name */}
      <label className="block w-full">
        <span className="mb-3 block text-sm font-semibold text-slate-300">
          Your player name
        </span>

        <div className="flex h-16 w-full items-center gap-4 rounded-2xl border border-white/10 bg-[#080e19] px-5 transition focus-within:border-[#7048ff] focus-within:ring-4 focus-within:ring-[#7048ff]/15">
          <Users size={20} className="shrink-0 text-[#a78bff]" />

          <input
            value={name}
            onChange={e => setName(e.target.value.slice(0, 30))}
            minLength="2"
            maxLength="30"
            required
            placeholder="Enter your player name"
            className={inputClasses}
          />
        </div>
      </label>

      {/* Room code */}
      {mode === 'join' && (
        <label className="block w-full">
          <span className="mb-3 block text-sm font-semibold text-slate-300">
            Room code
          </span>

          <div className="flex h-16 w-full items-center gap-4 rounded-2xl border border-white/10 bg-[#080e19] px-5 transition focus-within:border-[#7048ff] focus-within:ring-4 focus-within:ring-[#7048ff]/15">
            <LockKeyhole size={20} className="shrink-0 text-[#a78bff]" />

            <input
              value={code}
              onChange={e =>
                setCode(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6)
                )
              }
              minLength="6"
              maxLength="6"
              pattern="[A-Z0-9]{6}"
              placeholder="ENTER CODE"
              required
              className={`${inputClasses} font-mono font-bold tracking-[0.25em]`}
            />
          </div>

          <small className="mt-2 block text-xs text-slate-500">
            Ask your friend for their 6-character room code.
          </small>
        </label>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm leading-6 text-red-300">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-400/20 font-bold">
            !
          </span>
          {error}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={busy}
        style={{ background: '#7048ff' }}
        className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl px-5 text-base font-extrabold text-white shadow-lg shadow-[#7048ff]/25 transition hover:-translate-y-0.5 hover:bg-[#805dff] hover:shadow-[#7048ff]/40 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
      >
        {busy ? (
          <>
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Please wait...
          </>
        ) : (
          <>
            {mode === 'create' ? 'Create game room' : 'Join game room'}
            <ArrowRight size={20} />
          </>
        )}
      </button>

    </form>

    {/* Divider */}
    <div className="my-8 flex items-center gap-4">
      <div className="h-px flex-1 bg-white/10" />
      <span className="text-[10px] font-bold tracking-[0.2em] text-slate-500">
        GAME FEATURES
      </span>
      <div className="h-px flex-1 bg-white/10" />
    </div>

    {/* Benefits */}
    <div className="grid grid-cols-3 gap-2">

      <div className="flex flex-col items-center gap-2 rounded-xl bg-white/[0.035] px-2 py-4 text-center">
        <Wifi size={19} className="text-[#a78bff]" />
        <span className="text-xs font-medium text-slate-400">Live play</span>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-xl bg-white/[0.035] px-2 py-4 text-center">
        <Users size={19} className="text-[#a78bff]" />
        <span className="text-xs font-medium text-slate-400">2 players</span>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-xl bg-white/[0.035] px-2 py-4 text-center">
        <MessageCircle size={19} className="text-[#a78bff]" />
        <span className="text-xs font-medium text-slate-400">Chat</span>
      </div>

    </div>

    {/* Security */}
    <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
      <ShieldCheck size={15} className="text-[#a78bff]" />
      Your game session is protected.
    </div>

  </div>

  <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-slate-500">
    <Sparkles size={15} className="text-[#a78bff]" />
    Good luck, have fun and enjoy the game!
  </p>

</section>

        </div>
      </main>
    </div>
  )
}

export default RoomSetup
