'use client';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { ToastProvider } from './Toast';

export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <ToastProvider>
      <div className="shell">
        <Sidebar open={open} onNavigate={() => setOpen(false)} />
        <div className={`backdrop ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
        <main className="main">
          <div className="topbar-mobile">
            <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
            StockWise
          </div>
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
