import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Brand from '../components/Brand'
import { api, PLAYER_NAME_RE, EMAIL_RE } from '../lib/api'
function AuthPage({ mode = 'login' }) {
  const navigate = useNavigate()
  useEffect(()=>{if(localStorage.getItem('bingoToken')) navigate('/')},[navigate])
  const [username,setUsername] = useState('')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [confirm,setConfirm] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const signup = mode === 'signup'
  async function submit(e) {
    e.preventDefault(); setError('')
    if (signup && !PLAYER_NAME_RE.test(username.trim())) { setError('Username must be 2–30 characters and use letters, numbers, spaces, dots, apostrophes or hyphens.'); return }
    if (!EMAIL_RE.test(email.trim())) { setError('Enter a valid email address.'); return }
    if (!password || password.length > 128) { setError('Password is required and must be 128 characters or fewer.'); return }
    if (signup && password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true)
    try {
      const data = await api(`/api/auth/${signup?'signup':'login'}/`, {method:'POST', body:JSON.stringify(signup?{username,email,password}:{email,password})})
      localStorage.setItem('bingoToken',data.token)
      localStorage.setItem('bingoUsername',data.user.username)
      navigate('/')
    } catch(err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <div className="auth-shell"><div className="auth-card"><Brand/><div className="eyebrow">PLAYER ACCOUNT</div><h1>{signup?'Create your account':'Welcome back'}</h1><p>{signup?'Sign up to save your player name and join friends.':'Sign in to continue to your games.'}</p><form onSubmit={submit} className="auth-form">{signup&&<label>Username<input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required minLength="2" maxLength="30" title="2–30 letters, numbers, spaces, dots, apostrophes or hyphens" placeholder="Your player name"/></label>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value.slice(0,254))} autoComplete="email" maxLength="254" required placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value.slice(0,128))} autoComplete={signup?'new-password':'current-password'} required minLength="8" maxLength="128" placeholder="At least 8 characters"/></label>{signup&&<label>Confirm password<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value.slice(0,128))} autoComplete="new-password" required minLength="8" maxLength="128" placeholder="Enter password again"/></label>}{error&&<div className="error-message">{error}</div>}<button className="button button-primary submit-button" disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'} <ArrowRight size={17}/></button></form><div className="auth-switch">{signup?'Already have an account?':'New to Bingo Arena?'} <Link to={signup?'/login':'/signup'}>{signup?'Sign in':'Create account'}</Link></div></div></div>
}

export default AuthPage
