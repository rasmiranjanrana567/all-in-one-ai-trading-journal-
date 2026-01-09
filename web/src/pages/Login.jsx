import React, { useState } from 'react'
import axios from 'axios'

export default function Login(){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(e){
    e.preventDefault()
    try{
      const res = await axios.post(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/auth/login`, { email, password })
      localStorage.setItem('token', res.data.token)
      window.location.href = '/dashboard'
    }catch(err){
      setError(err.response?.data?.error || 'Login failed')
    }
  }

  return (
    <div className="auth-card">
      <h2>Login</h2>
      <form onSubmit={submit}>
        <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
        <button>Login</button>
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  )
}
