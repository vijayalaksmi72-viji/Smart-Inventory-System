'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Pencil, Trash2, PackagePlus, Search, AlertTriangle, PackageX } from 'lucide-react';
import { api, formatCurrency, formatNumber } from '@/lib/api';
import Modal from '@/components/Modal';
import StatusBadge from '@/components/StatusBadge';
import { useToast } from '@/components/Toast';

const EMPTY = { name: '', sku: '', category: '', price: '', quantity: '', reorder_level: 10, supplier_id: '' };

function ProductsView() {
  const toast = useToast();
  const params = useSearchParams();
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({ low: 0, out: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(params.get('status') || '');
  const [category, setCategory] = useState('');

  const [form, setForm] = useState(null);       // product being added/edited
  const [stockFor, setStockFor] = useState(null); // product whose stock is being changed
  const [removing, setRemoving] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (status) qs.set('status', status);
      if (category) qs.set('category', category);
      const [list, all, cats] = await Promise.all([
        api(`/products?${qs}`), api('/products'), api('/products/categories'),
      ]);
      setProducts(list);
      setCategories(cats);
      setSummary({
        low: all.filter((p) => p.status === 'low_stock').length,
        out: all.filter((p) => p.status === 'out_of_stock').length,
      });
      setError('');
    } catch (e) { setError(e.message); }
    setLoading(false);
  }, [search, status, category]);

  // Reload when filters change (small delay while typing in the search box)
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => { api('/suppliers').then(setSuppliers).catch(() => {}); }, []);

  const openAdd = () => { setFormError(''); setForm({ ...EMPTY }); };
  const openEdit = (p) => { setFormError(''); setForm({ ...p, supplier_id: p.supplier_id || '', category: p.category || '' }); };

  const saveProduct = async () => {
    setSaving(true); setFormError('');
    try {
      const body = {
        name: form.name, sku: form.sku, category: form.category,
        price: Number(form.price), quantity: Number(form.quantity),
        reorder_level: Number(form.reorder_level), supplier_id: form.supplier_id || null,
      };
      if (form.id) await api(`/products/${form.id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      toast(form.id ? 'Product updated' : 'Product added');
      setForm(null);
      load();
    } catch (e) { setFormError(e.message); }
    setSaving(false);
  };

  const deleteProduct = async () => {
    try {
      await api(`/products/${removing.id}`, { method: 'DELETE' });
      toast('Product deleted');
      setRemoving(null);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <div className="page-head">
        <div><h1>Products</h1><p>Add products, track stock levels and update quantities.</p></div>
        <div className="actions"><button className="btn btn-primary" onClick={openAdd}><Plus size={17} /> Add product</button></div>
      </div>

      {summary.out > 0 && (
        <div className="banner red"><PackageX size={20} /><div><strong>{summary.out} out of stock.</strong> Restock these products as soon as possible.</div></div>
      )}
      {summary.low > 0 && (
        <div className="banner amber"><AlertTriangle size={20} /><div><strong>{summary.low} running low.</strong> Stock is at or below the reorder level.</div></div>
      )}
      {error && <div className="banner error">{error}</div>}

      <div className="toolbar">
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#6b7690' }} />
          <input className="input" style={{ paddingLeft: 36, maxWidth: 'none' }} placeholder="Search by name or SKU"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All stock levels</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th><th>Category</th><th>Supplier</th>
              <th className="num">Price</th><th className="num">Stock</th><th>Status</th><th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7}><div className="spinner" /></td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={7} className="empty"><strong>No products found</strong>Change the filters or add a new product.</td></tr>
            ) : products.map((p) => (
              <tr key={p.id}>
                <td><div className="cell-title">{p.name}</div><div className="cell-sub">{p.sku}</div></td>
                <td>{p.category || '—'}</td>
                <td>{p.supplier_name || '—'}</td>
                <td className="num">{formatCurrency(p.price)}</td>
                <td className="num"><strong>{formatNumber(p.quantity)}</strong><div className="cell-sub">reorder at {p.reorder_level}</div></td>
                <td><StatusBadge status={p.status} /></td>
                <td>
                  <div className="row-actions">
                    <button className="icon-btn" title="Update stock" aria-label={`Update stock for ${p.name}`} onClick={() => setStockFor(p)}><PackagePlus size={18} /></button>
                    <button className="icon-btn" title="Edit" aria-label={`Edit ${p.name}`} onClick={() => openEdit(p)}><Pencil size={17} /></button>
                    <button className="icon-btn danger" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><Trash2 size={17} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal title={form.id ? 'Edit product' : 'Add product'} onClose={() => setForm(null)}
          footer={<>
            <button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={saveProduct} disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Add product'}</button>
          </>}>
          <div className="modal-body">
            {formError && <div className="banner error">{formError}</div>}
            <div className="form-grid">
              <div className="field full"><label htmlFor="f-name">Product name</label><input id="f-name" className="input" value={form.name} onChange={set('name')} /></div>
              <div className="field"><label htmlFor="f-sku">SKU</label><input id="f-sku" className="input" value={form.sku} onChange={set('sku')} placeholder="e.g. ELC-010" /></div>
              <div className="field"><label htmlFor="f-cat">Category</label><input id="f-cat" className="input" list="cats" value={form.category} onChange={set('category')} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="field"><label htmlFor="f-price">Price (₹)</label><input id="f-price" type="number" min="0" step="0.01" className="input" value={form.price} onChange={set('price')} /></div>
              <div className="field"><label htmlFor="f-qty">Quantity in stock</label><input id="f-qty" type="number" min="0" className="input" value={form.quantity} onChange={set('quantity')} /></div>
              <div className="field"><label htmlFor="f-rl">Reorder level</label><input id="f-rl" type="number" min="0" className="input" value={form.reorder_level} onChange={set('reorder_level')} /></div>
              <div className="field"><label htmlFor="f-sup">Supplier</label>
                <select id="f-sup" className="select" style={{ width: '100%' }} value={form.supplier_id} onChange={set('supplier_id')}>
                  <option value="">No supplier</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {stockFor && <StockModal product={stockFor} onClose={() => setStockFor(null)} onDone={(msg) => { toast(msg); setStockFor(null); load(); }} />}

      {removing && (
        <Modal title="Delete product" onClose={() => setRemoving(null)}
          footer={<><button className="btn" onClick={() => setRemoving(null)}>Keep product</button><button className="btn btn-danger" onClick={deleteProduct}>Delete product</button></>}>
          <div className="modal-body">Delete <strong>{removing.name}</strong> ({removing.sku})? Its sales history will be deleted too. This cannot be undone.</div>
        </Modal>
      )}
    </>
  );
}

function StockModal({ product, onClose, onDone }) {
  const [action, setAction] = useState('add');
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const HINTS = {
    add: 'Adds units to the current stock (e.g. a delivery arrived).',
    remove: 'Removes units without recording a sale (damaged or lost items).',
    sale: 'Removes units and records a sale. Sales feed the demand forecast.',
    set: 'Replaces the stock with the exact number you enter (stock count).',
  };

  const submit = async () => {
    setSaving(true); setError('');
    try {
      await api(`/products/${product.id}/stock`, { method: 'PATCH', body: { action, quantity: Number(quantity) } });
      onDone('Stock updated');
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  return (
    <Modal title={`Update stock · ${product.name}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={submit} disabled={saving || quantity === ''}>{saving ? 'Saving…' : 'Update stock'}</button></>}>
      <div className="modal-body">
        {error && <div className="banner error">{error}</div>}
        <p style={{ marginBottom: 14 }}>Current stock: <strong>{product.quantity}</strong> units</p>
        <div className="seg">
          {[['add', 'Add'], ['remove', 'Remove'], ['sale', 'Sale'], ['set', 'Set to']].map(([key, label]) => (
            <button key={key} className={action === key ? 'on' : ''} onClick={() => setAction(key)}>{label}</button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="s-qty">Quantity</label>
          <input id="s-qty" type="number" min={action === 'set' ? 0 : 1} className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus />
        </div>
        <p className="hint">{HINTS[action]}</p>
      </div>
    </Modal>
  );
}

export default function ProductsPage() {
  // useSearchParams needs a Suspense boundary in Next.js
  return <Suspense fallback={<div className="spinner" />}><ProductsView /></Suspense>;
}
