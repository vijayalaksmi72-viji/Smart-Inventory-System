/*
  DEMAND FORECASTING LOGIC
  ------------------------
  Input : weekly sales totals for the last 12 weeks (oldest -> newest)
  Output: predicted sales for the next weeks

  Two simple, explainable methods are blended together:
   1) Moving average    - average of the last 4 weeks (captures current level)
   2) Linear regression - a straight "trend line" through all 12 weeks
                          (captures growth or decline)
  Final prediction = average of both methods (never below zero).
*/

function linearRegression(values) {
  const n = values.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  values.forEach((y, x) => {
    sumX += x; sumY += y; sumXY += x * y; sumXX += x * x;
  });
  const denominator = n * sumXX - sumX * sumX;
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function movingAverage(values, window = 4) {
  const recent = values.slice(-window);
  return recent.reduce((a, b) => a + b, 0) / (recent.length || 1);
}

function forecastWeeks(weekly, horizonWeeks = 4) {
  const { slope, intercept } = linearRegression(weekly);
  const ma = movingAverage(weekly);
  const predictions = [];
  for (let k = 0; k < horizonWeeks; k++) {
    const trendValue = intercept + slope * (weekly.length + k);
    predictions.push(Math.max(0, Math.round((trendValue + ma) / 2)));
  }
  let trend = 'stable';
  if (slope > 0.3) trend = 'increasing';
  else if (slope < -0.3) trend = 'decreasing';
  return { predictions, slope, trend, movingAvg: ma };
}

module.exports = { forecastWeeks, linearRegression, movingAverage };
