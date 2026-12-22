'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Mail, Phone, MapPin, User, Package } from 'lucide-react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';

const EMPTY = { name: '', contact_person: '', email: '', phone: '', address: '' };

export default function SuppliersPage() {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api('/suppliers').then((d) => { setSuppliers(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    setSaving(true); setFormError('');
    try {
      const body = { name: form.name, contact_person: form.contact_person, email: form.email, phone: form.phone, address: form.address };
      if (form.id) await api(`/suppliers/${form.id}`, { method: 'PUT', body });
      else await api('/suppliers', { method: 'POST', body });
      toast(form.id ? 'Supplier updated' : 'Supplier added');
      setForm(null);
      load();
    } catch (e) { setFormError(e.message); }
    setSaving(false);
  };

  const remove = async () => {
    try {
      await api(`/suppliers/${removing.id}`, { method: 'DELETE' });
      toast('Supplier deleted');
      setRemoving(null);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <div className="page-head">
        <div><h1>Suppliers</h1><p>Keep contact details for everyone who supplies your stock.</p></div>
        <div className="actions"><button className="btn btn-primary" onClick={() => { setFormError(''); setForm({ ...EMPTY }); }}><Plus size={17} /> Add supplier</button></div>
      </div>
      {error && <div className="banner error">{error}</div>}

      {loading ? <div className="spinner" /> : suppliers.length === 0 ? (
        <div className="card empty"><strong>No suppliers yet</strong>Add your first supplier to link it with products.</div>
      ) : (
        <div className="supplier-grid">
          {suppliers.map((s) => (
            <div className="supplier-card" key={s.id}>
              <header>
                <div><h3>{s.name}</h3><span className="badge blue" style={{ marginTop: 6 }}><Package size={12} /> {s.product_count} product{s.product_count === 1 ? '' : 's'}</span></div>
                <div className="row-actions">
                  <button className="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => { setFormError(''); setForm({ ...s, contact_person: s.contact_person || '', email: s.email || '', phone: s.phone || '', address: s.address || '' }); }}><Pencil size={17} /></button>
                  <button className="icon-btn danger" aria-label={`Delete ${s.name}`} onClick={() => setRemoving(s)}><Trash2 size={17} /></button>
                </div>
              </header>
              {s.contact_person && <div className="contact-line"><User size={16} />{s.contact_person}</div>}
              {s.email && <div className="contact-line"><Mail size={16} /><a href={`mailto:${s.email}`}>{s.email}</a></div>}
              {s.phone && <div className="contact-line"><Phone size={16} /><a href={`tel:${s.phone}`}>{s.phone}</a></div>}
              {s.address && <div className="contact-line"><MapPin size={16} />{s.address}</div>}
            </div>
          ))}
        </div>
      )}

      {form && (
        <Modal title={form.id ? 'Edit supplier' : 'Add supplier'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Add supplier'}</button></>}>
          <div className="modal-body">
            {formError && <div className="banner error">{formError}</div>}
            <div className="form-grid">
              <div className="field full"><label htmlFor="s-name">Supplier name</label><input id="s-name" className="input" value={form.name} onChange={set('name')} /></div>
              <div className="field"><label htmlFor="s-person">Contact person</label><input id="s-person" className="input" value={form.contact_person} onChange={set('contact_person')} /></div>
              <div className="field"><label htmlFor="s-phone">Phone</label><input id="s-phone" className="input" value={form.phone} onChange={set('phone')} /></div>
              <div className="field full"><label htmlFor="s-email">Email</label><input id="s-email" type="email" className="input" value={form.email} onChange={set('email')} /></div>
              <div className="field full"><label htmlFor="s-addr">Address</label><textarea id="s-addr" rows={2} className="textarea" value={form.address} onChange={set('address')} /></div>
            </div>
          </div>
        </Modal>
      )}

      {removing && (
        <Modal title="Delete supplier" onClose={() => setRemoving(null)}
          footer={<><button className="btn" onClick={() => setRemoving(null)}>Keep supplier</button><button className="btn btn-danger" onClick={remove}>Delete supplier</button></>}>
          <div className="modal-body">Delete <strong>{removing.name}</strong>? Its {removing.product_count} product{removing.product_count === 1 ? '' : 's'} will stay in your inventory, but will have no supplier.</div>
        </Modal>
      )}
    </>
  );
}
