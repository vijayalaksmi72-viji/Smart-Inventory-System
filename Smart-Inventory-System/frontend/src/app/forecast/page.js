'use client';
import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, ShoppingCart, Hourglass } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { api, formatNumber } from '@/lib/api';
import StatCard from '@/components/StatCard';

const TREND = {
  increasing: { label: 'Rising', cls: 'green', icon: TrendingUp },
  decreasing: { label: 'Falling', cls: 'red', icon: TrendingDown },
  stable: { label: 'Steady', cls: 'blue', icon: Minus },
};

export default function ForecastPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    setData(null);
    api(`/forecast?days=${days}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [days]);

  useEffect(() => {
    if (!selected) return;
    setDetail(null);
    api(`/forecast/${selected}`).then(setDetail).catch((e) => setError(e.message));
  }, [selected]);

  if (error) return <div className="banner error">{error}</div>;
  if (!data) return <div className="spinner" aria-label="Loading" />;

  const needReorder = data.products.filter((p) => p.suggestedReorder > 0);
  const soon = data.products.filter((p) => p.daysOfStock !== null && p.daysOfStock < days);
  const sorted = [...data.products].sort((a, b) => b.suggestedReorder - a.suggestedReorder);

  return (
    <>
      <div className="page-head">
        <div><h1>Demand forecast</h1><p>Estimated demand based on the last 12 weeks of sales (moving average + trend line).</p></div>
        <div className="actions">
          <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Forecast period">
            <option value={7}>Next 7 days</option><option value={14}>Next 14 days</option>
            <option value={30}>Next 30 days</option><option value={60}>Next 60 days</option>
          </select>
        </div>
      </div>

      <div className="grid-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <StatCard label={`Expected units sold (${days} days)`} value={formatNumber(data.products.reduce((s, p) => s + p.predictedDemand, 0))} icon={TrendingUp} tone="teal" />
        <StatCard label="Products to reorder" value={needReorder.length} icon={ShoppingCart} tone="amber" />
        <StatCard label={`Will run out within ${days} days`} value={soon.length} icon={Hourglass} tone="red" />
      </div>

      {selected && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>{detail ? detail.product.name : 'Loading…'}</h2>
          <p className="sub">Weekly units sold — actual history and the forecast for the next 4 weeks</p>
          {detail ? (
            <div className="chart-box">
              <ResponsiveContainer>
                <LineChart data={detail.series} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid stroke="#e3e7ef" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="actual" name="Actual sales" stroke="#14213d" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} />
                  <Line type="monotone" dataKey="forecast" name="Forecast" stroke="#0f8b8d" strokeWidth={2.5} strokeDasharray="6 5" dot={{ r: 3 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="spinner" />}
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th><th className="num">In stock</th><th className="num">Avg / week</th>
              <th>Trend</th><th className="num">Forecast demand</th><th className="num">Stock lasts</th><th className="num">Suggested reorder</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const t = TREND[p.trend];
              return (
                <tr key={p.id} className={`clickable ${selected === p.id ? 'selected' : ''}`} onClick={() => setSelected(p.id)} title="Click to see the chart">
                  <td><div className="cell-title">{p.name}</div><div className="cell-sub">{p.sku}</div></td>
                  <td className="num">{formatNumber(p.quantity)}</td>
                  <td className="num">{p.avgWeeklySales}</td>
                  <td><span className={`badge ${t.cls}`}><t.icon size={13} /> {t.label}</span></td>
                  <td className="num"><strong>{formatNumber(p.predictedDemand)}</strong></td>
                  <td className="num">{p.daysOfStock === null ? '—' : `${p.daysOfStock} days`}</td>
                  <td className="num">{p.suggestedReorder > 0 ? <span className="badge amber">Order {formatNumber(p.suggestedReorder)}</span> : <span className="cell-sub">Enough stock</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hint">Click any row to see its weekly sales chart. Suggested reorder = forecast demand + reorder level − current stock.</p>
    </>
  );
}
