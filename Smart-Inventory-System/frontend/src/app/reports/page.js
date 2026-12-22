'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, API_URL, formatNumber } from '@/lib/api';

const MONEY_KEYS = ['price', 'stock_value'];
const STATUS_CLASS = { 'In stock': 'in_stock', 'Low stock': 'low_stock', 'Out of stock': 'out_of_stock' };

export default function ReportsPage() {
  const [tab, setTab] = useState('inventory');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setReport(null);
    api(`/reports/${tab}`).then((d) => { setReport(d); setError(''); }).catch((e) => setError(e.message));
  }, [tab]);

  const cell = (col, row) => {
    const v = row[col.key];
    if (col.key === 'status') return <span className={`badge ${STATUS_CLASS[v]}`}>{v}</span>;
    if (MONEY_KEYS.includes(col.key)) return `₹${formatNumber(v)}`;
    return v === '' || v === null ? '—' : v;
  };
  const numeric = (key) => ['price', 'quantity', 'reorder_level', 'stock_value', 'products_supplied', 'units_in_stock'].includes(key);

  return (
    <>
      <div className="page-head">
        <div><h1>Reports</h1><p>Review your data and download it as a CSV file for Excel or Google Sheets.</p></div>
        <div className="actions">
          {/* A normal link to the CSV endpoint - the browser downloads the file */}
          <a className="btn btn-primary" href={`${API_URL}/reports/${tab}/csv`} download><Download size={17} /> Export {tab} CSV</a>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'inventory'} className={tab === 'inventory' ? 'on' : ''} onClick={() => setTab('inventory')}>Inventory report</button>
        <button role="tab" aria-selected={tab === 'suppliers'} className={tab === 'suppliers' ? 'on' : ''} onClick={() => setTab('suppliers')}>Supplier report</button>
      </div>

      {error && <div className="banner error">{error}</div>}
      {!report && !error && <div className="spinner" />}
      {report && (
        <div className="table-wrap">
          <table>
            <thead><tr>{report.columns.map((c) => <th key={c.key} className={numeric(c.key) ? 'num' : ''}>{c.label}</th>)}</tr></thead>
            <tbody>
              {report.rows.length === 0 ? (
                <tr><td colSpan={report.columns.length} className="empty"><strong>Nothing to report yet</strong>Add some data first.</td></tr>
              ) : report.rows.map((r) => (
                <tr key={r.id}>{report.columns.map((c) => <td key={c.key} className={numeric(c.key) ? 'num' : ''}>{cell(c, r)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
