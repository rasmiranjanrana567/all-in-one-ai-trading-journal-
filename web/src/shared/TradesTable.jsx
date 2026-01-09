import React, { useState } from 'react'

// NOTE: This file is deprecated. The project now uses `TradesGrid` (react-data-grid) for an Excel-like editable table with keyboard-first editing, conditional formatting, and currency toggle. Kept for reference.

const columns = [
  'Date','Day','Instrument / Symbol','Market','Buy / Sell','Option Type','Entry Time','Exit Time','Entry Price','Exit Price','Quantity / Lot Size','Premium','Stop Loss','Target','Risk Amount','Reward Amount','Risk-Reward Ratio','Gross P&L','Charges','Net P&L','Trade Result','Strategy Used','Reason for Entry','Reason for Exit','Mistake in Entry','Mistake in Exit','Emotion Before Trade','Emotion During Trade','Emotion After Trade','Confidence Level','Learning from Trade','Trade Note','Rules'
]

export default function TradesTable({ trades, setTrades }){
  const [rows, setRows] = useState(trades || [])
  const [showForm, setShowForm] = useState(false)
  const token = localStorage.getItem('token')
  const [timer, setTimer] = useState(null)

  // Keep rows in sync when parent updates
  React.useEffect(()=>setRows(trades), [trades])

  function addRow(){
    setShowForm(true)
  }

  async function saveTrade(payload){
    try{
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Save failed')
      // prepend
      setRows(prev => [data, ...prev])
      setTrades(prev => [data, ...prev])
      setShowForm(false)
      startDisciplineTimer()
    }catch(err){
      alert(err.message)
    }
  }

  function startDisciplineTimer(){
    // 5 minutes (300s)
    const duration = 300
    let remaining = duration
    if (Notification && Notification.permission !== 'granted') Notification.requestPermission()
    setTimer({ remaining })
    const id = setInterval(()=>{
      remaining -= 1
      setTimer({ remaining })
      if (remaining <= 0){
        clearInterval(id)
        if (Notification && Notification.permission === 'granted') new Notification('Discipline Reminder', { body: '5 minutes passed since your trade. Time for a quick review.' })
        else alert('5 minutes passed since your trade. Time for a quick review.')
        setTimer(null)
      }
    }, 1000)
  }

  return (
    <div className="trades-table">
      <div className="table-controls">
        <button onClick={addRow}>+ Add Trade</button>
        <div className="view-toggle">Currency: INR / USD (toggle coming)</div>
      </div>

      {timer && <div className="timer">⏱️ {Math.floor(timer.remaining/60)}:{String(timer.remaining%60).padStart(2,'0')} remaining</div>}

      {showForm && <TradeForm onSave={saveTrade} onCancel={()=>setShowForm(false)} />}

      <div className="table-scroll">
        <table>
          <thead>
            <tr>{columns.map(c=> <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id}>
                {columns.map((c, idx)=> <td key={idx}>{row[c.toLowerCase()] || ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  )
}

function TradeForm({ onSave, onCancel }){
  const [date, setDate] = useState(new Date().toISOString().slice(0,10))
  const [instrument, setInstrument] = useState('')
  const [market, setMarket] = useState('CASH')
  const [buySell, setBuySell] = useState('BUY')
  const [entryPrice, setEntryPrice] = useState('')
  const [exitPrice, setExitPrice] = useState('')
  const [quantity, setQuantity] = useState('')
  const [stopLoss, setStopLoss] = useState('')
  const [target, setTarget] = useState('')
  const [charges, setCharges] = useState('')

  function submit(e){
    e.preventDefault()
    onSave({ date, instrument, market, buySell, entryPrice: entryPrice ? Number(entryPrice) : null, exitPrice: exitPrice ? Number(exitPrice) : null, quantity: quantity ? Number(quantity) : null, stopLoss: stopLoss ? Number(stopLoss) : null, target: target ? Number(target) : null, charges: charges ? Number(charges) : 0 })
  }

  return (
    <form className="trade-form" onSubmit={submit} style={{marginBottom:12,background:'#071022',padding:12,borderRadius:8}}>
      <div style={{display:'flex',gap:8}}>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} />
        <input placeholder="Instrument / Symbol" value={instrument} onChange={e=>setInstrument(e.target.value)} />
        <select value={market} onChange={e=>setMarket(e.target.value)}>
          <option value="CASH">Cash</option>
          <option value="FNO">FnO</option>
          <option value="CRYPTO">Crypto</option>
        </select>
        <select value={buySell} onChange={e=>setBuySell(e.target.value)}>
          <option>BUY</option>
          <option>SELL</option>
        </select>
      </div>
      <div style={{display:'flex',gap:8,marginTop:8}}>
        <input placeholder="Entry Price" value={entryPrice} onChange={e=>setEntryPrice(e.target.value)} />
        <input placeholder="Exit Price" value={exitPrice} onChange={e=>setExitPrice(e.target.value)} />
        <input placeholder="Quantity" value={quantity} onChange={e=>setQuantity(e.target.value)} />
        <input placeholder="Stop Loss" value={stopLoss} onChange={e=>setStopLoss(e.target.value)} />
        <input placeholder="Target" value={target} onChange={e=>setTarget(e.target.value)} />
        <input placeholder="Charges" value={charges} onChange={e=>setCharges(e.target.value)} />
      </div>
      <div style={{marginTop:8}}>
        <button type="submit">Save Trade</button>
        <button type="button" onClick={onCancel} style={{marginLeft:8}}>Cancel</button>
      </div>
    </form>
  )
}
