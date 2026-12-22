'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, Boxes, AlertTriangle, Truck, PackageX, RefreshCw } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar,
} from 'recharts';
import { api, formatCurrency, formatNumber } from '@/lib/api';
import StatCard from '@/components/StatCard';
import StatusBadge from '@/components/StatusBadge';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api('/dashboard').then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  if (error) return <div className="banner error">{error}</div>;
  if (!data) return <div className="spinner" aria-label="Loading" />;

  const shortDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Stock position and sales activity at a glance. Inventory value: <strong>{formatCurrency(data.inventoryValue)}</strong></p>
        </div>
        <button className="btn" onClick={load}><RefreshCw size={16} /> Refresh</button>
      </div>

      <div className="grid-stats">
        <StatCard label="Total products" value={formatNumber(data.totalProducts)} icon={Package} tone="blue" />
        <StatCard label="Available stock (units)" value={formatNumber(data.availableStock)} icon={Boxes} tone="teal" />
        <StatCard label="Low stock products" value={formatNumber(data.lowStock)} icon={AlertTriangle} tone="amber" />
        <StatCard label="Total suppliers" value={formatNumber(data.totalSuppliers)} icon={Truck} tone="green" />
      </div>

      {data.outOfStock > 0 && (
        <div className="banner red">
          <PackageX size={20} />
          <div><strong>{data.outOfStock} product{data.outOfStock > 1 ? 's are' : ' is'} out of stock.</strong>{' '}
            <Link href="/products?status=out_of_stock" style={{ textDecoration: 'underline' }}>Review them</Link></div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h2>Units sold per day</h2>
          <p className="sub">Last 30 days</p>
          <div className="chart-box">
            <ResponsiveContainer>
              <AreaChart data={data.salesTrend} margin={{ left: -10, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fillTeal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f8b8d" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#0f8b8d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e3e7ef" vertical={false} />
                <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={shortDate} formatter={(v) => [v, 'Units sold']} />
                <Area type="monotone" dataKey="units" stroke="#0f8b8d" strokeWidth={2.5} fill="url(#fillTeal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2>Stock alerts</h2>
          <p className="sub">Products at or below reorder level</p>
          {data.alerts.length === 0 ? (
            <div className="empty"><strong>All stocked up</strong>No product needs attention.</div>
          ) : (
            <div className="alert-list">
              {data.alerts.slice(0, 5).map((a) => (
                <div className="alert-item" key={a.id}>
                  <div>
                    <div className="cell-title">{a.name}</div>
                    <div className="cell-sub">{a.quantity} left · reorder at {a.reorder_level}</div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid-2e">
        <div className="card">
          <h2>Stock by category</h2>
          <p className="sub">Units currently on hand</p>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={data.byCategory} margin={{ left: -10, right: 8, top: 8 }}>
                <CartesianGrid stroke="#e3e7ef" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [v, 'Units']} cursor={{ fill: '#f2f4f8' }} />
                <Bar dataKey="stock" fill="#14213d" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2>Top sellers</h2>
          <p className="sub">Units sold in the last 30 days</p>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={data.topSelling} layout="vertical" margin={{ left: 20, right: 12, top: 8 }}>
                <CartesianGrid stroke="#e3e7ef" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#6b7690' }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: '#1d2433' }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [v, 'Units sold']} cursor={{ fill: '#f2f4f8' }} />
                <Bar dataKey="sold" fill="#0f8b8d" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}
