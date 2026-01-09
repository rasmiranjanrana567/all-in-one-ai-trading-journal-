import React, { useEffect, useState } from 'react'
import axios from 'axios'

import TradesGrid from '../shared/TradesGrid'

export default function Dashboard(){
  const [trades, setTrades] = useState([])
  const [user, setUser] = useState(null)
  const token = localStorage.getItem('token')

  useEffect(()=>{
    async function load(){
      try{
        const [trRes, userRes] = await Promise.all([
          axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        ])
        setTrades(trRes.data)
        setUser(userRes.data)
      }catch(err){
        console.error(err)
      }
    }
    load()
  },[])

  function logout(){
    localStorage.removeItem('token')
    window.location.href = '/login'
  }

  return (
    <div className="dashboard">
      <header>
        <h1>All-in-One AI Trading Journal</h1>
        <div style={{textAlign:'right'}}>
          <div className="disclaimer">This is a trading journal and educational tool. It does not provide investment advice or trading signals.</div>
          {user && <div style={{fontSize:12,color:'#9aa'}}>Signed in as {user.email} • <button onClick={logout}>Logout</button></div>}
        </div>
      </header>

      <main>
        <TradesGrid trades={trades} setTrades={setTrades} />
      </main>

      <footer>
        <small>© All-in-One AI Trading Journal • {new Date().getFullYear()}</small>
      </footer>
    </div>
  )
}
