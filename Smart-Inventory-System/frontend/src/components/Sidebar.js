'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Package, Truck, TrendingUp, FileText, Boxes } from 'lucide-react';

const LINKS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/forecast', label: 'Demand forecast', icon: TrendingUp },
  { href: '/reports', label: 'Reports', icon: FileText },
];

export default function Sidebar({ open, onNavigate }) {
  const pathname = usePathname();
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Boxes size={20} color="#fff" /></div>
        <div>
          <div className="brand-name">StockWise</div>
          <div className="brand-sub">Inventory &amp; supply chain</div>
        </div>
      </div>
      <nav className="nav">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={active ? 'active' : ''} onClick={onNavigate}>
              <Icon size={19} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-foot">
  Smart Inventory System<br />
  Built with Next.js · Node.js · PostgreSQL · Redis
</div>
    </aside>
  );
}
