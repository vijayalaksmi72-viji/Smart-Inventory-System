export default function StatCard({ label, value, icon: Icon, tone = 'teal' }) {
  return (
    <div className="stat">
      <div className={`stat-icon tone-${tone}`}><Icon size={22} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </div>
  );
}
