
import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  ChevronRight,
  Gamepad2,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  Crown
} from 'lucide-react'
import '../styles/home.css'

import Brand from '../components/Brand'
import { api } from '../lib/api'

function Home() {
  const navigate = useNavigate()

  const [isStaff, setIsStaff] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)

  const username = localStorage.getItem('bingoUsername') || 'Player'
  const initial = username.charAt(0).toUpperCase()

  useEffect(() => {
    let active = true

    const verifyUser = async () => {
      const token = localStorage.getItem('bingoToken')

      if (!token) {
        navigate('/login', { replace: true })
        return
      }

      try {
        const user = await api('/api/auth/me/')

        if (active) {
          setIsStaff(!!user.is_staff)
        }
      } catch {
        localStorage.removeItem('bingoToken')
        localStorage.removeItem('bingoUsername')
        navigate('/login', { replace: true })
      } finally {
        if (active) setLoading(false)
      }
    }

    verifyUser()

    return () => {
      active = false
    }
  }, [navigate])

  const handleLogout = async () => {
    if (loggingOut) return

    setLoggingOut(true)

    try {
      await api('/api/auth/logout/', { method: 'POST' })
    } catch {
      // Clear the local session even if the server is unavailable.
    } finally {
      localStorage.removeItem('bingoToken')
      localStorage.removeItem('bingoUsername')
      navigate('/login', { replace: true })
    }
  }

const games = [
  {
    id: 1,
    name: 'Classic Bingo',
    category: 'MULTIPLAYER',
    description: 'Challenge your friends in the ultimate number-calling showdown.',
    status: 'Available now',
    active: true,
    route: '/games/bingo',
    players: '2 Players',
    color: 'bingo',
    number: '01',
    image: '/images/img.jpg',
  },
  {
    id: 2,
    name: 'Tic Tac Toe',
    category: 'STRATEGY',
    description: 'A simple board. A battle of minds. Three in a row wins.',
    status: 'Coming soon',
    active: false,
    players: '2 Players',
    color: 'tic',
    number: '02',
    image: '/images/img2.jpg',
  },
  {
    id: 3,
    name: 'Chess',
    category: 'CLASSIC STRATEGY',
    description: 'Think ahead, master your moves and outsmart your opponent.',
    status: 'Coming soon',
    active: false,
    players: '2 Players',
    color: 'chess',
    number: '03',
    image: '/images/img3.jpg',
  },
  {
    id: 4,
    name: 'Ludo',
    category: 'BOARD GAME',
    description: 'Roll the dice, move your tokens and race towards victory.',
    status: 'Coming soon',
    active: false,
    players: '2–4 Players',
    color: 'ludo',
    number: '04',
    image: '/images/img4.jpg',
  },
]
  if (loading) {
    return (
      <div className="hub-loading">
        <div className="hub-loader"></div>
        <span>Preparing your arena...</span>
      </div>
    )
  }

  return (
    <div className="hub-page">

      {/* Background effects */}
      <div className="hub-bg-glow hub-glow-one"></div>
      <div className="hub-bg-glow hub-glow-two"></div>
      <div className="hub-grid-overlay"></div>

      {/* Navigation */}
      <header className="hub-navbar">
        <div className="hub-nav-inner">

          <div className="hub-brand">
            <Brand />
          </div>

          <div className="hub-nav-right">

            <div className="hub-online-indicator">
              <span className="hub-online-dot"></span>
              ARENA ONLINE
            </div>

            {isStaff && (
              <a href="/admin/" className="hub-admin-link">
                <ShieldCheck size={16} />
                Admin
              </a>
            )}

            <div className="hub-profile">
              <div className="hub-avatar">{initial}</div>
              <div className="hub-profile-info">
                
                <strong>{username}</strong>
              </div>
            </div>

            <button
              className="hub-logout"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Log out"
            >
              <LogOut size={17} />
              <span>{loggingOut ? 'Leaving...' : 'Logout'}</span>
            </button>

          </div>
        </div>
      </header>

      {/* Main */}
      <main className="hub-main">

        {/* Hero */}
        <section className="hub-hero">

          <div className="hub-hero-content">

           

            <h1>
              Play together.
              <br />
              <span>Win together.</span>
            </h1>

            <p>
              Your next great game night starts here.
              Choose your game, create a room and invite your friends
              to the arena.
            </p>

            <div className="hub-hero-actions">
              <a href="#games" className="hub-primary-btn">
                Explore games
                <ArrowUpRight size={18} />
              </a>

              <div className="hub-live-status">
                <span className="hub-live-dot"></span>
                Ready when you are
              </div>
            </div>

          </div>

          <div className="hub-hero-art">
            <div className="hub-art-ring ring-one"></div>
            <div className="hub-art-ring ring-two"></div>

            <div className="hub-art-card">
              <span className="hub-art-label">THE ARENA</span>
              <div className="hub-art-emoji">🎮</div>
              <strong>GAME ON!</strong>
              <span>LET THE BATTLE BEGIN</span>
            </div>

            {/* <div className="hub-floating-icon float-one">🎱</div>
            <div className="hub-floating-icon float-two">🏆</div>
            <div className="hub-floating-icon float-three">🎲</div> */}
          </div>

          <div className="hub-hero-index">01 / GAME HUB</div>

        </section>

        {/* Quick information */}
        <section className="hub-stats">

          <div className="hub-stat">
            <div className="hub-stat-icon">
              <Gamepad2 size={20} />
            </div>
            <div>
              <strong>04</strong>
              <span>GAMES IN HUB</span>
            </div>
          </div>

          <div className="hub-stat">
            <div className="hub-stat-icon">
              <Zap size={20} />
            </div>
            <div>
              <strong>01</strong>
              <span>PLAYABLE NOW</span>
            </div>
          </div>

          <div className="hub-stat">
            <div className="hub-stat-icon">
              <Users size={20} />
            </div>
            <div>
              <strong>2–4</strong>
              <span>PLAYERS PER GAME</span>
            </div>
          </div>

          <div className="hub-stat">
            <div className="hub-stat-icon">
              <Crown size={20} />
            </div>
            <div>
              <strong>∞</strong>
              <span>FUN MOMENTS</span>
            </div>
          </div>

        </section>

        {/* Games */}
{/* Games */}
<section className="hub-games-section" id="games">

  <div className="hub-section-heading">
    <div>
     
      <h2>Explore the <span>games.</span></h2>
      <p>Choose your battlefield and bring your friends along.</p>
    </div>

    <span className="hub-game-count">
      {games.length} GAMES
    </span>
  </div>

  <div className="hub-game-grid">

    {games.map((game) => {
      const cardContent = (
        <>
          <div className="hub-game-image">
            <img
              src={game.image}
              alt={`${game.name} game`}
              loading="lazy"
            />

            <div className="hub-image-overlay"></div>

            <div className="hub-image-top">
              <span className="hub-game-number">
                {game.number}
              </span>

              <span className={`hub-game-badge ${game.active ? 'badge-active' : ''}`}>
                {game.active ? (
                  <>
                    <span className="hub-badge-dot"></span>
                    AVAILABLE NOW
                  </>
                ) : (
                  <>
                    <LockKeyhole size={12} />
                    COMING SOON
                  </>
                )}
              </span>
            </div>

            <div className="hub-image-title">
              <span>{game.category}</span>
              <h3>{game.name}</h3>
            </div>

            {game.active && (
              <div className="hub-image-open">
                <ArrowUpRight size={21} />
              </div>
            )}
          </div>

          <div className="hub-game-card-content">
            <p>{game.description}</p>

            <div className="hub-card-bottom">
              <span className="hub-player-count">
                <Users size={15} />
                {game.players}
              </span>

              <span className={`hub-card-action ${game.active ? 'action-active' : ''}`}>
                {game.active ? 'Enter arena' : 'Coming soon'}
                {game.active ? (
                  <ArrowUpRight size={17} />
                ) : (
                  <LockKeyhole size={15} />
                )}
              </span>
            </div>
          </div>
        </>
      )

      return game.active ? (
        <Link
          key={game.id}
          to={game.route}
          className={`hub-game-card hub-card-${game.color}`}
          aria-label={`Open ${game.name}`}
        >
          {cardContent}
        </Link>
      ) : (
        <div
          key={game.id}
          className={`hub-game-card is-locked hub-card-${game.color}`}
          aria-disabled="true"
        >
          {cardContent}
        </div>
      )
    })}

  </div>
</section>

        {/* Bottom banner */}
        <section className="hub-bottom-banner">
          <div className="hub-banner-icon">🏆</div>
          <div>
            <span>YOUR NEXT VICTORY AWAITS</span>
            <h3>Good games. Great friends. Unforgettable moments.</h3>
          </div>
          <a href="#games" className="hub-banner-link">
            Find a game <ArrowUpRight size={17} />
          </a>
        </section>

      </main>

      {/* Footer */}
      <footer className="hub-footer">
        <Brand />
        <span>Made for good game nights. © 2026 Bingo Arena</span>
        <span className="hub-footer-right">PLAY FAIR. HAVE FUN.</span>
      </footer>

    </div>
  )
}

export default Home
