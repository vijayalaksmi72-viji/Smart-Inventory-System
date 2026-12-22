import './globals.css';
import AppShell from '@/components/AppShell';

export const metadata = {
  title: 'StockWise - Smart Inventory & Supply Chain',
  description: 'Inventory, supplier, forecasting and reporting dashboard',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
