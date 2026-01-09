export function computeDerived(row){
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

export function validateRow(row){
  const errors = {}
  if (!row.date) errors.date = 'Date is required'
  if (!row.instrument || String(row.instrument).trim() === '') errors.instrument = 'Instrument / Symbol is required'
  if (row.entryPrice != null && row.entryPrice !== '' && isNaN(Number(row.entryPrice))) errors.entryPrice = 'Entry Price must be a number'
  if (row.exitPrice != null && row.exitPrice !== '' && isNaN(Number(row.exitPrice))) errors.exitPrice = 'Exit Price must be a number'
  if (row.quantity != null && row.quantity !== '' && (isNaN(Number(row.quantity)) || Number(row.quantity) <= 0)) errors.quantity = 'Quantity must be a number greater than 0'
  if (row.confidenceLevel != null && row.confidenceLevel !== '' && (isNaN(Number(row.confidenceLevel)) || Number(row.confidenceLevel) < 1 || Number(row.confidenceLevel) > 5)) errors.confidenceLevel = 'Confidence Level must be 1-5'
  return errors
}
