import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import DataGrid from 'react-data-grid'
import axios from 'axios'
import { computeDerived, validateRow } from './tradeUtils'

const COLUMNS_ORDER = [
  { key: 'date', name: 'Date', editable: true },
  { key: 'day', name: 'Day' },
  { key: 'instrument', name: 'Instrument / Symbol', editable: true },
  { key: 'market', name: 'Market', editable: true },
  { key: 'buySell', name: 'Buy / Sell', editable: true },
  { key: 'optionType', name: 'Option Type', editable: true },
  { key: 'entryTime', name: 'Entry Time', editable: true },
  { key: 'exitTime', name: 'Exit Time', editable: true },
  { key: 'entryPrice', name: 'Entry Price', editable: true },
  { key: 'exitPrice', name: 'Exit Price', editable: true },
  { key: 'quantity', name: 'Quantity / Lot Size', editable: true },
  { key: 'premium', name: 'Premium', editable: true },
  { key: 'stopLoss', name: 'Stop Loss', editable: true },
  { key: 'target', name: 'Target', editable: true },
  { key: 'riskAmount', name: 'Risk Amount' },
  { key: 'rewardAmount', name: 'Reward Amount' },
  { key: 'riskRewardRatio', name: 'Risk-Reward Ratio' },
  { key: 'grossPnL', name: 'Gross P&L' },
  { key: 'charges', name: 'Charges', editable: true },
  { key: 'netPnL', name: 'Net P&L' },
  { key: 'tradeResult', name: 'Trade Result' },
  { key: 'strategyUsed', name: 'Strategy Used', editable: true },
  { key: 'reasonForEntry', name: 'Reason for Entry', editable: true },
  { key: 'reasonForExit', name: 'Reason for Exit', editable: true },
  { key: 'mistakeInEntry', name: 'Mistake in Entry', editable: true },
  { key: 'mistakeInExit', name: 'Mistake in Exit', editable: true },
  { key: 'emotionBeforeTrade', name: 'Emotion Before Trade', editable: true },
  { key: 'emotionDuringTrade', name: 'Emotion During Trade', editable: true },
  { key: 'emotionAfterTrade', name: 'Emotion After Trade', editable: true },
  { key: 'confidenceLevel', name: 'Confidence Level (1-5)', editable: true },
  { key: 'learningFromTrade', name: 'Learning from Trade', editable: true },
  { key: 'tradeNote', name: 'Trade Note', editable: true },
  { key: 'rules', name: 'Rules', editable: true },
]

function computeDerived(row){
  const entry = Number(row.entryPrice) || 0
  const exit = Number(row.exitPrice) || 0
  const qty = Number(row.quantity) || 0
  const multiplier = (row.buySell || 'BUY').toUpperCase() === 'BUY' ? 1 : -1
  const grossPnL = ((exit - entry) * qty) * multiplier
  const charges = Number(row.charges) || 0
  const netPnL = grossPnL - charges

  let riskAmount = Number(row.riskAmount) || null
  let rewardAmount = Number(row.rewardAmount) || null
  if (row.stopLoss != null && row.entryPrice != null && row.stopLoss !== ''){
    riskAmount = Math.abs((Number(row.entryPrice) - Number(row.stopLoss)) * qty)
  }
  if (row.target != null && row.entryPrice != null && row.target !== ''){
    rewardAmount = Math.abs((Number(row.target) - Number(row.entryPrice)) * qty)
  }
  let riskRewardRatio = null
  if (riskAmount && rewardAmount) riskRewardRatio = riskAmount === 0 ? null : (rewardAmount / riskAmount)

  let tradeResult = 'BE'
  if (netPnL > 0) tradeResult = 'WIN'
  else if (netPnL < 0) tradeResult = 'LOSS'

  return { grossPnL, netPnL, riskAmount, rewardAmount, riskRewardRatio, tradeResult }
}

export default function TradesGrid({ trades, setTrades }){
  const [rows, setRows] = useState(trades || [])
  const [currency, setCurrency] = useState('INR')
  const [rate, setRate] = useState(1)
  const [focusedRowId, setFocusedRowId] = useState(null)
  const [validationErrors, setValidationErrors] = useState({})
  const [editModal, setEditModal] = useState(null) // { rowId, draft }
  const gridRef = useRef(null)
  const token = localStorage.getItem('token')

  useEffect(()=>setRows(trades), [trades])

  useEffect(()=>{
    async function fetchRate(){
      if (currency === 'INR') return setRate(1)
      try{ const res = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades/rate?base=INR&to=USD`); setRate(res.data.rate || 1) }catch(e){ console.warn(e); setRate(1) }
    }
    fetchRate()
  },[currency])

  // keyboard navigation & edit modal
  useEffect(()=>{
    function onKey(e){
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')){
        e.preventDefault()
        const targetRow = focusedRowId ? rows.find(r=>r.id === focusedRowId) : rows.find(r=> String(r.id).startsWith('local-'))
        if (targetRow) handleSaveWithValidation(targetRow)
        return
      }
      if (e.key === 'ArrowDown'){
        e.preventDefault()
        if (!rows.length) return
        const idx = Math.max(0, rows.findIndex(r=>r.id === focusedRowId))
        const next = rows[Math.min(rows.length - 1, idx + 1)]
        if (next) setFocusedRowId(next.id)
        return
      }
      if (e.key === 'ArrowUp'){
        e.preventDefault()
        if (!rows.length) return
        const idx = Math.max(0, rows.findIndex(r=>r.id === focusedRowId))
        const next = rows[Math.max(0, idx - 1)]
        if (next) setFocusedRowId(next.id)
        return
      }
      if (e.key === 'Enter'){
        e.preventDefault()
        // Start inline editing for first editable column in the focused row
        const r = rows.find(rr=>rr.id === focusedRowId) || rows[0]
        if (r){
          const firstEditable = COLUMNS_ORDER.find(c => c.editable)
          if (firstEditable){
            setEditingCell({ rowId: r.id, key: firstEditable.key })
          }
        }
        return
      }
      if (e.key === 'Escape'){
        if (editModal) setEditModal(null)
        if (editingCell) setEditingCell(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  },[rows, focusedRowId, editModal, editingCell])

  // keyboard: Ctrl/Cmd+S to save focused or first unsaved
  useEffect(()=>{
    function onKey(e){
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')){
        e.preventDefault()
        const targetRow = focusedRowId ? rows.find(r=>r.id === focusedRowId) : rows.find(r=> String(r.id).startsWith('local-'))
        if (targetRow) handleSaveWithValidation(targetRow)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  },[focusedRowId, rows])

  // Validation
  function validateRow(row){
    const errors = []
    if (!row.date) errors.push('Date is required')
    if (!row.instrument || String(row.instrument).trim() === '') errors.push('Instrument / Symbol is required')
    if (row.entryPrice != null && row.entryPrice !== '' && isNaN(Number(row.entryPrice))) errors.push('Entry Price must be a number')
    if (row.exitPrice != null && row.exitPrice !== '' && isNaN(Number(row.exitPrice))) errors.push('Exit Price must be a number')
    if (row.quantity != null && row.quantity !== '' && (isNaN(Number(row.quantity)) || Number(row.quantity) <= 0)) errors.push('Quantity must be a number greater than 0')
    if (row.confidenceLevel != null && row.confidenceLevel !== '' && (isNaN(Number(row.confidenceLevel)) || Number(row.confidenceLevel) < 1 || Number(row.confidenceLevel) > 5)) errors.push('Confidence Level must be an integer 1-5')
    return errors
  }

  const [editingCell, setEditingCell] = useState(null) // { rowId, key }

  const columns = useMemo(()=>COLUMNS_ORDER.map(c=>({ key: c.key, name: c.name, editable: c.editable })),[rows])

  // Inline editor component used by formatters
  function InlineEditor({ row, colKey }){
    const initial = row[colKey]
    const ref = useRef(null)
    const [val, setVal] = useState(initial == null ? '' : initial)
    useEffect(()=>{ if (ref.current) ref.current.focus() }, [])

    function commit(){
      const updatedRow = { ...row }
      // coerce numeric fields
      if (['entryPrice','exitPrice','quantity','premium','stopLoss','target','charges','confidenceLevel'].includes(colKey)){
        updatedRow[colKey] = val === '' ? null : Number(val)
      }else{
        updatedRow[colKey] = val
      }
      // Recompute derived fields
      const derived = computeDerived(updatedRow)
      updatedRow.grossPnL = derived.grossPnL
      updatedRow.netPnL = derived.netPnL
      updatedRow.riskAmount = derived.riskAmount
      updatedRow.rewardAmount = derived.rewardAmount
      updatedRow.riskRewardRatio = derived.riskRewardRatio
      updatedRow.tradeResult = derived.tradeResult
      const updatedRows = rows.map(r => r.id === row.id ? updatedRow : r)
      setRows(updatedRows)
      setEditingCell(null)
      // validate row
      const errs = validateRow(updatedRow)
      setValidationErrors(prev => ({ ...prev, [row.id]: errs }))
    }

    function cancel(){ setEditingCell(null) }

    function onKey(e){
      if (e.key === 'Enter'){
        e.preventDefault(); commit()
      }else if (e.key === 'Escape'){
        e.preventDefault(); cancel()
      }else if (e.key === 'Tab'){
        e.preventDefault()
        commit()
        // move to next editable cell
        const idx = COLUMNS_ORDER.findIndex(c=>c.key === colKey)
        let nextCol = null
        for (let i=idx+1;i<COLUMNS_ORDER.length;i++) if (COLUMNS_ORDER[i].editable){ nextCol = COLUMNS_ORDER[i].key; break }
        if (nextCol){ setEditingCell({ rowId: row.id, key: nextCol }); return }
        // else move to next row first editable
        const rIdx = rows.findIndex(r=>r.id === row.id)
        const nextRow = rows[Math.min(rows.length-1, rIdx+1)]
        if (nextRow){ setEditingCell({ rowId: nextRow.id, key: COLUMNS_ORDER.find(c=>c.editable).key }) }
      }
    }

    // choose input type
    if (['market','buySell','optionType'].includes(colKey)){
      const opts = colKey === 'market' ? ['CASH','FNO','CRYPTO'] : colKey === 'buySell' ? ['BUY','SELL'] : ['Call','Put','NA']
      return (
        <select ref={ref} value={val} onChange={e=>setVal(e.target.value)} onKeyDown={onKey} onBlur={commit}>
          {opts.map(o=> <option key={o} value={o}>{o}</option>)}
        </select>
      )
    }

    return <input ref={ref} value={val} onChange={e=>setVal(e.target.value)} onKeyDown={onKey} onBlur={commit} />
  }

  // Formatter uses inline editor when active
  function getFormatterFor(key, currency, rate){
    return function Formatter({ row }){
      if (editingCell && editingCell.rowId === row.id && editingCell.key === key){
        return <InlineEditor row={row} colKey={key} />
      }
      const val = row[key]
      const rowErrs = validationErrors[row.id] || {}
      const hasCellError = !!rowErrs[key]
      const style = hasCellError ? { padding: '2px 4px', borderRadius:4, border: '1px solid rgba(220,38,38,0.6)' } : { padding: '2px 4px' }

      if (key === 'netPnL'){
        const converted = currency === 'INR' ? val : (val != null ? (val * rate) : val)
        const cls = val > 0 ? 'net-positive' : val < 0 ? 'net-negative' : ''
        return <div className={cls} style={style} title={hasCellError ? rowErrs[key] : ''}>{converted != null ? Number(converted).toFixed(2) : ''} {currency}</div>
      }
      if (key === 'riskRewardRatio'){
        const r = Number(val) || 0
        const cls = r >= 2 ? 'rr-green' : (r >= 1 && r < 1.5 ? 'rr-yellow' : 'rr-red')
        return <div className={cls} style={{padding:4,borderRadius:4,textAlign:'center'}}>{r ? r.toFixed(2) : ''}</div>
      }
      return <div style={style} title={hasCellError ? rowErrs[key] : ''}>{val != null ? String(val) : ''}</div>
    }
  }
  async function handleSaveWithValidation(row){
    const errs = validateRow(row)
    const hasErr = Object.keys(errs).length > 0
    setValidationErrors(prev => ({ ...prev, [row.id]: errs }))
    if (hasErr){
      const messages = Object.values(errs).join('\n')
      alert('Cannot save:\n' + messages)
      return
    }
    // clear errors for this row then save
    setValidationErrors(prev => { const c = { ...prev }; delete c[row.id]; return c })
    await saveRow(row)
  }

  // Save (create or update)
  async function saveRow(row){
    try{
      if (row.id && String(row.id).startsWith('local-')){
        // create
        const res = await axios.post(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades`, row, { headers: { Authorization: `Bearer ${token}` } })
        const created = res.data
        setRows(prev => prev.map(r => r.id === row.id ? created : r))
        setTrades(prev => [created, ...prev.filter(p=>p.id !== row.id)])
      }else{
        const res = await axios.put(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades/${row.id}`, row, { headers: { Authorization: `Bearer ${token}` } })
        const updated = res.data
        setRows(prev => prev.map(r => r.id === row.id ? updated : r))
        setTrades(prev => prev.map(p => p.id === row.id ? updated : p))
      }
    }catch(err){ alert(err.response?.data?.error || 'Save failed') }
  }

  async function deleteRow(row){
    if (!row.id || String(row.id).startsWith('local-')){
      setRows(prev => prev.filter(r => r.id !== row.id))
      setTrades(prev => prev.filter(r => r.id !== row.id))
      return
    }
    try{
      await axios.delete(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/trades/${row.id}`, { headers: { Authorization: `Bearer ${token}` } })
      setRows(prev => prev.filter(r => r.id !== row.id))
      setTrades(prev => prev.filter(r => r.id !== row.id))
    }catch(e){ alert('Delete failed') }
  }

  // Handle edits: recompute derived fields
  const onRowsChange = useCallback((newRows, changes) => {
    const index = changes.indexes[0]
    const row = { ...newRows[index] }
    // OptionType rule enforcement
    if (row.market !== 'FNO') row.optionType = 'NA'

    // compute day from date
    if (row.date) row.day = new Date(row.date).toLocaleDateString('en-US', { weekday: 'long' })

    const derived = computeDerived(row)
    row.grossPnL = derived.grossPnL
    row.netPnL = derived.netPnL
    row.riskAmount = derived.riskAmount
    row.rewardAmount = derived.rewardAmount
    row.riskRewardRatio = derived.riskRewardRatio
    row.tradeResult = derived.tradeResult

    const updatedRows = [...newRows]
    updatedRows[index] = row
    setRows(updatedRows)
  },[setRows])

  async function saveAllUnsaved(){
    const unsaved = rows.filter(r => String(r.id).startsWith('local-'))
    if (!unsaved.length) return alert('No unsaved rows')
    let done = 0
    for (const r of unsaved){
      const errs = validateRow(r)
      if (Object.keys(errs).length){
        alert('Cannot save all: validation failed for one or more rows')
        setValidationErrors(prev => ({ ...prev, [r.id]: errs }))
        return
      }
    }
    for (const r of unsaved){
      try{ await saveRow(r); done++ }catch(e){ console.warn('save failed', e) }
    }
    alert(`Saved ${done} rows`)
  }

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:8}}>
        <div>
          <button onClick={()=>setRows(prev=>[{ id: `local-${Date.now()}`, date: new Date().toISOString().slice(0,10), day: new Date().toLocaleDateString('en-US', { weekday: 'long' }), instrument: '', market: 'CASH', buySell: 'BUY', optionType: 'NA' }, ...prev])}>+ Add Trade</button>
          <button onClick={saveAllUnsaved} style={{marginLeft:8}}>Save All Unsaved</button>
        </div>
        <div>
          <label style={{marginRight:8}}>Currency:</label>
          <select value={currency} onChange={e=>setCurrency(e.target.value)}>
            <option value="INR">INR</option>
            <option value="USD">USD</option>
          </select>
          <span style={{marginLeft:12,fontSize:12,color:'#9aa'}}>Rate: {currency === 'INR' ? '1' : `1 INR = ${(rate || 0).toFixed(4)} USD`}</span>
        </div>
      </div>

      {/* Prefer react-data-grid for performant editing; fall back to native table if unavailable */}
      {DataGrid ? (
        <DataGrid
          columns={columns.map(c => ({ key: c.key, name: c.name, editable: c.editable, formatter: ({ row }) => (editingCell && editingCell.rowId === row.id && editingCell.key === c.key) ? <InlineEditor row={row} colKey={c.key} /> : getFormatterFor(c.key, currency, rate)({ row }) }))}
          rows={rows}
          onRowsChange={(newRows)=>{ setRows(newRows) }}
          rowKeyGetter={r=>r.id}
          onRowClick={(row)=>setFocusedRowId(row.id)}
        />
      ) : (
        <div className="table-wrap" role="grid">
          <table className="grid-table" role="table">
            <thead>
              <tr>
                {columns.map(col => <th key={col.key}>{col.name}</th>)}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id} role="row" className={focusedRowId === row.id ? 'focused-row' : ''} onClick={()=>setFocusedRowId(row.id)}>
                  {columns.map(col => (
                    <td key={col.key} role="gridcell" onDoubleClick={()=>setEditingCell({ rowId: row.id, key: col.key })}>
                      {editingCell && editingCell.rowId === row.id && editingCell.key === col.key ? <InlineEditor row={row} colKey={col.key} /> : getFormatterFor(col.key, currency, rate)({ row })}
                    </td>
                  ))}
                  <td><RowActions row={row} onSave={saveRow} onDelete={deleteRow} onQuickSave={() => handleSaveWithValidation(row)} onEdit={() => setEditModal({ rowId: row.id, draft: { ...row } })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}


      {editModal && <EditModal modal={editModal} onClose={()=>setEditModal(null)} onSave={async (draft)=>{ await handleSaveWithValidation(draft); setEditModal(null) }} />}

      <style>{`.rdg-cell { font-size:13px } .net-positive { color: #16a34a; font-weight:600 } .net-negative { color:#dc2626; font-weight:600 } .rr-green { background:#052e14;color:#86efac } .rr-yellow { background:#2b2a0d;color:#f7f089 } .rr-red { background:#3b0f0f;color:#fca5a5 } .unsaved-indicator { color:#fbbf24; font-weight:700; margin-right:6px } .cell-error { box-shadow: inset 0 -2px 0 0 #dc2626 } .edit-modal { position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); background:#071526;padding:16px;border-radius:8px;min-width:520px; z-index:1000 } .edit-modal input, .edit-modal select { background:transparent;border:1px solid #233;padding:8px;border-radius:6px;color:var(--text); width:100% }`}</style>
    </div>
  )
}


function RowActions({ row, onSave, onDelete, onQuickSave, onEdit }){
  const isUnsaved = String(row.id || '').startsWith('local-')
  return (
    <div style={{display:'flex',gap:8,alignItems:'center'}}>
      {isUnsaved && <div title="Unsaved" className="unsaved-indicator">*</div>}
      <button onClick={()=>onQuickSave(row)} aria-label="Save row">Save (Ctrl/Cmd+S)</button>
      <button onClick={()=>onEdit(row)} aria-label="Edit row">Edit (Enter)</button>
      <button onClick={()=>onDelete(row)} aria-label="Delete row">Delete</button>
    </div>
  )
}

function EditModal({ modal, onClose, onSave }){
  const { draft } = modal
  const [state, setState] = useState({ ...draft })
  useEffect(()=>{ const el = document.getElementById('edit-modal-first'); if (el) el.focus() }, [])
  function change(key, v){ setState(s=>({ ...s, [key]: v })) }
  return (
    <div className="edit-modal" role="dialog" aria-modal="true">
      <h3>Edit Trade</h3>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
        <div>
          <label>Date</label>
          <input id="edit-modal-first" type="date" value={state.date?.slice(0,10) || ''} onChange={e=>change('date', e.target.value)} />
        </div>
        <div>
          <label>Instrument</label>
          <input value={state.instrument||''} onChange={e=>change('instrument', e.target.value)} />
        </div>
        <div>
          <label>Market</label>
          <select value={state.market||'CASH'} onChange={e=>change('market', e.target.value)}>
            <option value="CASH">Cash</option>
            <option value="FNO">FnO</option>
            <option value="CRYPTO">Crypto</option>
          </select>
        </div>
        <div>
          <label>Buy / Sell</label>
          <select value={state.buySell||'BUY'} onChange={e=>change('buySell', e.target.value)}>
            <option>BUY</option>
            <option>SELL</option>
          </select>
        </div>
        <div>
          <label>Entry Price</label>
          <input value={state.entryPrice||''} onChange={e=>change('entryPrice', e.target.value)} />
        </div>
        <div>
          <label>Exit Price</label>
          <input value={state.exitPrice||''} onChange={e=>change('exitPrice', e.target.value)} />
        </div>
        <div>
          <label>Quantity</label>
          <input value={state.quantity||''} onChange={e=>change('quantity', e.target.value)} />
        </div>
        <div>
          <label>Charges</label>
          <input value={state.charges||''} onChange={e=>change('charges', e.target.value)} />
        </div>
      </div>
      <div style={{marginTop:12,display:'flex',justifyContent:'flex-end',gap:8}}>
        <button onClick={()=>onClose()}>Cancel (Esc)</button>
        <button onClick={()=>onSave(state)}>Save</button>
      </div>
    </div>
  )
}

function getFormatterFor(key, currency, rate){
  return function Formatter({ row }){
    const val = row[key]
    const rowErrs = validationErrors[row.id] || {}
    const hasCellError = !!rowErrs[key]
    const style = hasCellError ? { padding: '2px 4px', borderRadius:4, border: '1px solid rgba(220,38,38,0.6)' } : { padding: '2px 4px' }

    if (key === 'netPnL'){
      const converted = currency === 'INR' ? val : (val != null ? (val * rate) : val)
      const cls = val > 0 ? 'net-positive' : val < 0 ? 'net-negative' : ''
      return <div className={cls} style={style} title={hasCellError ? rowErrs[key] : ''}>{converted != null ? Number(converted).toFixed(2) : ''} {currency}</div>
    }
    if (key === 'riskRewardRatio'){
      const r = Number(val) || 0
      const cls = r >= 2 ? 'rr-green' : (r >= 1 && r < 1.5 ? 'rr-yellow' : 'rr-red')
      return <div className={cls} style={{padding:4,borderRadius:4,textAlign:'center'}}>{r ? r.toFixed(2) : ''}</div>
    }
    return <div style={style} title={hasCellError ? rowErrs[key] : ''}>{val != null ? String(val) : ''}</div>
  }
}