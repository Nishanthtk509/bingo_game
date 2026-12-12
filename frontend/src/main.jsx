import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AuthPage from './pages/AuthPage'
import Home from './pages/Home'
import RoomSetup from './pages/RoomSetup'
import GameRoom from './pages/GameRoom'
import './styles.css'
import './index.css'

function App() {
  return <BrowserRouter><Routes>
    <Route path="/login" element={<AuthPage mode="login"/>}/>
    <Route path="/signup" element={<AuthPage mode="signup"/>}/>
    <Route path="/" element={<Home/>}/>
    <Route path="/games/bingo" element={<RoomSetup/>}/>
    <Route path="/room/:code" element={<GameRoom/>}/>
  </Routes></BrowserRouter>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
