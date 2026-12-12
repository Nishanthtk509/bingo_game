import React from 'react'
export const EMOJI_SOUND_DEFAULTS = { '👋':'chime', '😀':'pop', '😂':'laugh', '😍':'sparkle', '🔥':'laser', '👏':'clap', '😎':'bass', '😮':'boing', '💪':'impact', '🎉':'party', '🍀':'chime', '❤️':'heart' }
export function playChatSound(message = '💬', incoming = false) {
  try {
    const prefs = JSON.parse(localStorage.getItem('bingoSoundPrefs') || '{}')
    if (prefs.muted) return
    const emoji = Array.from(message || '').find(char => EMOJI_SOUND_DEFAULTS[char]) || '💬'
    const style = prefs.sounds?.[emoji] || EMOJI_SOUND_DEFAULTS[emoji] || 'chime'
    const volume = Math.max(0,Math.min(1,Number(prefs.volume ?? 0.45)))
    if (!volume) return
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const presets = {chime:[880,1320,'sine'],pop:[520,180,'triangle'],laugh:[620,920,'square'],sparkle:[1100,1760,'sine'],laser:[980,260,'sawtooth'],clap:[210,120,'triangle'],bass:[180,90,'sawtooth'],boing:[320,760,'triangle'],impact:[140,70,'square'],party:[660,990,'square'],heart:[440,660,'sine'],message:[700,940,'sine']}
    const [from,to,wave] = presets[style] || presets.message
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(incoming ? from*1.08 : from,ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(Math.max(35,incoming?to*1.08:to),ctx.currentTime+0.13)
    gain.gain.setValueAtTime(0.0001,ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002,volume*0.16),ctx.currentTime+0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.23)
    osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+0.24);osc.onended=()=>ctx.close()
  } catch {}
}

export function playVictorySound(won=true) {
  try {
    const AudioCtx=window.AudioContext||window.webkitAudioContext
    if(!AudioCtx)return
    const ctx=new AudioCtx()
    const notes=won?[523.25,659.25,783.99,1046.5]:[392,349.23,293.66]
    notes.forEach((frequency,index)=>{
      const oscillator=ctx.createOscillator(),gain=ctx.createGain()
      oscillator.type='triangle';oscillator.frequency.value=frequency
      const start=ctx.currentTime+index*(won?0.13:0.19)
      gain.gain.setValueAtTime(0.0001,start);gain.gain.exponentialRampToValueAtTime(0.13,start+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,start+0.28)
      oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(start);oscillator.stop(start+0.3)
    })
    setTimeout(()=>ctx.close(),1600)
  } catch {}
}

export function getLineCount(grid, marked) {
  const has = n => marked.has(n)
  let count = 0
  for (let r=0;r<5;r++) if (grid[r].every(has)) count++
  for (let c=0;c<5;c++) if (grid.every(row=>has(row[c]))) count++
  if (grid.every((row,i)=>has(row[i]))) count++
  if (grid.every((row,i)=>has(row[4-i]))) count++
  return count
}
