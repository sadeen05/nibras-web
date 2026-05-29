import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../lib/api';

export default function AdminDashboard({ defaultTab = 'criteria' }) {
  const { user } = useAuth();
  const { t } = useLang();
  const [tab, setTab] = useState(defaultTab);
  const [criteria, setCriteria] = useState([]);
  const [grid, setGrid] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [gridEdits, setGridEdits] = useState({});
  const [criteriaEdits, setCriteriaEdits] = useState({});
  const [toast, setToast] = useState(null);

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    api.get('/api/admin/criteria').then(c => { setCriteria(c); setCriteriaEdits(Object.fromEntries(c.map(x => [x.key, x.value]))); }).catch(() => {});
    api.get('/api/admin/grid').then(g => { setGrid(g); setGridEdits(Object.fromEntries(g.map(x => [x.regionId, x.availableMw]))); }).catch(() => {});
    api.get('/api/admin/verifications', user?.token).then(setVerifications).catch(() => {});
    api.get('/api/admin/audit-log', user?.token).then(setAuditLogs).catch(() => {});
  }, []);

  const saveCriteria = async (key) => {
    await api.put(`/api/admin/criteria/${key}`, { value: criteriaEdits[key] }, user?.token);
    const updated = await api.get('/api/admin/criteria');
    setCriteria(updated);
    showToast(`✅ Criteria "${key}" updated to ${criteriaEdits[key]}`);
  };

  const saveGrid = async (regionId) => {
    await api.put(`/api/admin/grid/${regionId}`, { availableMw: parseFloat(gridEdits[regionId]) }, user?.token);
    const updated = await api.get('/api/admin/grid');
    setGrid(updated);
    showToast(`⚡ Grid updated — map broadcast sent to all investors.`);
  };

  const handleVerification = async (id, approved) => {
    let reason = "";
    if (!approved) {
      reason = window.prompt("Enter rejection reason for this land deed:");
      if (reason === null) return; // Cancelled
    }
    await api.put(`/api/admin/verifications/${id}`, { approved, reason }, user?.token);
    setVerifications(vs => vs.filter(v => v.id !== id));
    api.get('/api/admin/audit-log', user?.token).then(setAuditLogs).catch(() => {});
    showToast(approved ? '✅ Land parcel approved.' : '❌ Land parcel rejected.');
  };

  const statusColor = (s) => s === 'Green' ? 'green' : s === 'Amber' ? 'amber' : 'red';

  return (
    <div>
      <h2 className="section-title">{t('adminHub')}</h2>
      <p className="section-sub">Manage platform criteria, grid capacities, and land verifications.</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {[['criteria', '📋', t('criteria')], ['grid', '⚡', t('gridCapacity')], ['verify', '🔍', t('verifications')], ['audit', '📜', t('auditLog')]].map(([id, icon, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            className="btn btn-ghost btn-sm"
            style={{ borderRadius: '8px 8px 0 0', borderBottom: tab === id ? '2px solid var(--green)' : '2px solid transparent', color: tab === id ? 'var(--green)' : undefined }}
            onClick={() => setTab(id)}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {/* CRITERIA TAB */}
      {tab === 'criteria' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">📋 Global Feasibility Criteria</span>
          </div>
          <table className="data-table">
            <thead><tr><th>Key</th><th>Description</th><th>Value</th><th>Last Updated</th><th>{t('actions')}</th></tr></thead>
            <tbody>
              {criteria.map(c => (
                <tr key={c.key}>
                  <td><code style={{ background: 'var(--bg-secondary)', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>{c.key}</code></td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{c.description}</td>
                  <td>
                    <input
                      id={`criteria-${c.key}`}
                      className="field-input"
                      style={{ width: 100, padding: '6px 10px', fontSize: 14 }}
                      value={criteriaEdits[c.key] || ''}
                      onChange={e => setCriteriaEdits(prev => ({ ...prev, [c.key]: e.target.value }))}
                    />
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(c.updatedAt).toLocaleDateString()}</td>
                  <td>
                    <button className="btn btn-primary btn-sm" onClick={() => saveCriteria(c.key)}>{t('save')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* GRID TAB */}
      {tab === 'grid' && (
        <div className="regions-grid">
          {grid.map(r => (
            <div key={r.regionId} className={`region-card ${statusColor(r.status)}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>{r.regionName}</strong>
                <span className={`badge badge-${statusColor(r.status)}`}>{r.status}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
                {r.availableMw.toFixed(0)} / {r.totalMw} MW free
              </div>
              <div className="progress-bar" style={{ marginBottom: 10 }}>
                <div className={`progress-fill ${statusColor(r.status)}`} style={{ width: `${(1 - r.availableMw / r.totalMw) * 100}%` }} />
              </div>
              <input
                id={`grid-${r.regionId}`}
                type="range"
                className="region-mw-slider"
                min={0}
                max={r.totalMw}
                value={gridEdits[r.regionId] || r.availableMw}
                onChange={e => setGridEdits(prev => ({ ...prev, [r.regionId]: parseFloat(e.target.value) }))}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                <span>0 MW</span><span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{Number(gridEdits[r.regionId] || r.availableMw).toFixed(0)} MW</span><span>{r.totalMw} MW</span>
              </div>
              <button className="btn btn-primary btn-sm w-full" style={{ justifyContent: 'center' }} onClick={() => saveGrid(r.regionId)}>
                {t('save')} & Broadcast
              </button>
            </div>
          ))}
        </div>
      )}

      {/* VERIFICATIONS TAB */}
      {tab === 'verify' && (
        <div className="card">
          <div className="card-header"><span className="card-title">🔍 Pending Deed Verifications</span></div>
          {verifications.length === 0 ? <p className="text-muted">{t('noData')}</p> : (
            <table className="data-table">
              <thead><tr><th>Plot</th><th>Owner</th><th>Region</th><th>Area</th><th>Submitted</th><th>{t('actions')}</th></tr></thead>
              <tbody>
                {verifications.map(v => (
                  <tr key={v.id}>
                    <td><strong>{v.plotNumber || `#${v.id.slice(0,6)}`}</strong></td>
                    <td>{v.ownerName}</td>
                    <td>{v.regionName}</td>
                    <td>{v.areaDonums} Donums</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(v.submittedAt).toLocaleDateString()}</td>
                    <td style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-primary btn-sm" onClick={() => handleVerification(v.id, true)}>{t('approve')} ✓</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleVerification(v.id, false)}>{t('reject')} ✗</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {tab === 'audit' && (
        <div className="card">
          <div className="card-header"><span className="card-title">📜 Audit Log</span></div>
          {auditLogs.length === 0 ? <p className="text-muted">No audit entries yet. Make changes above to see them logged here.</p> : (
            <table className="data-table">
              <thead><tr><th>Timestamp</th><th>Admin</th><th>Action</th><th>Entity</th><th>Previous</th><th>New</th></tr></thead>
              <tbody>
                {auditLogs.map(l => (
                  <tr key={l.logId}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(l.timestamp).toLocaleString()}</td>
                    <td>{l.adminName || '—'}</td>
                    <td><span className={`badge badge-${l.actionType === 'Update' ? 'blue' : l.actionType === 'Approve' ? 'green' : 'red'}`}>{l.actionType}</span></td>
                    <td><code style={{ fontSize: 12 }}>{l.entityName}</code></td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{l.previousValue}</td>
                    <td style={{ fontSize: 12, color: 'var(--green)' }}>{l.newValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>{toast.text}</div>
        </div>
      )}
    </div>
  );
}
