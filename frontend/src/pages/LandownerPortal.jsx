import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../lib/api';

const FIELDS = ['plotNumber', 'area', 'slope', 'distanceToGrid', 'irradiance', 'elevation'];
const REGIONS = [
  { id: 'maan', name: "Ma'an" }, { id: 'mafraq', name: 'Mafraq' },
  { id: 'aqaba', name: 'Aqaba' }, { id: 'amman', name: 'Amman' },
  { id: 'zarqa', name: 'Zarqa' }, { id: 'irbid', name: 'Irbid' },
  { id: 'balqa', name: 'Al-Balqa' }, { id: 'karak', name: 'Karak' },
  { id: 'tafileh', name: 'Tafileh' }, { id: 'madaba', name: 'Madaba' },
  { id: 'jarash', name: 'Jarash' }, { id: 'ajloun', name: 'Ajloun' },
];

export default function LandownerPortal() {
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const hubRef = useRef(null);

  const [tab, setTab] = useState('submit');
  const [submissions, setSubmissions] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [region, setRegion] = useState('maan');
  const [values, setValues] = useState({ plotNumber: '', area: '', slope: '', distanceToGrid: '', irradiance: '', elevation: '' });
  const [fieldState, setFieldState] = useState(() =>
    Object.fromEntries(FIELDS.map(f => [f, { status: 'idle', message: '' }]))
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const hub = new signalR.HubConnectionBuilder()
      .withUrl('http://localhost:5000/hubs/validation')
      .withAutomaticReconnect()
      .build();

    hub.on('ReceiveValidationResult', ({ field, status, message }) => {
      setFieldState(prev => ({ ...prev, [field]: { status, message } }));
    });

    hub.on('CriteriaUpdated', () => {
      Object.entries(values).forEach(([field, val]) => {
        if (val !== '') triggerValidation(hub, field, val, region);
      });
    });

    hub.start().catch(() => {});
    hubRef.current = hub;

    const wfHub = new signalR.HubConnectionBuilder()
      .withUrl(`http://localhost:5000/hubs/workflow?access_token=${user?.token}`)
      .withAutomaticReconnect()
      .build();

    wfHub.on('ReceiveNotification', (msg) => {
      setNotifications(prev => [msg, ...prev]);
      setToast({ type: 'success', text: `🔔 ${msg}` });
      setTimeout(() => setToast(null), 5000);
      if (tab === 'submissions') loadSubmissions();
    });

    wfHub.start().catch(() => {});

    return () => { hub.stop(); wfHub.stop(); }
  }, [user?.token, tab]);

  const loadSubmissions = () => {
    api.get('/api/land/my-submissions', user?.token).then(setSubmissions).catch(() => {});
  };

  useEffect(() => {
    if (tab === 'submissions') {
      loadSubmissions();
    }
  }, [tab, user?.token]);

  const triggerValidation = (hub, field, value, reg) => {
    if (hub?.state === signalR.HubConnectionState.Connected) {
      if (field === 'plotNumber') {
        hub.invoke('ValidateStringInput', field, value).catch(() => {});
      } else {
        const num = parseFloat(value);
        if (!isNaN(num)) hub.invoke('ValidateLandInput', field, num, reg).catch(() => {});
      }
    }
  };

  const handleChange = (field, val) => {
    setValues(prev => ({ ...prev, [field]: val }));
    if (val === '') {
      setFieldState(prev => ({ ...prev, [field]: { status: 'idle', message: '' } }));
      return;
    }
    setFieldState(prev => ({ ...prev, [field]: { status: 'validating', message: '' } }));
    setTimeout(() => triggerValidation(hubRef.current, field, val, region), 400);
  };

  const allValid = FIELDS.every(f => fieldState[f].status === 'valid');

  const handleSubmit = async () => {
    if (!allValid) return;
    setSubmitting(true);
    const selectedRegion = REGIONS.find(r => r.id === region);
    await api.post('/api/land', {
      ownerId: user?.email || 'demo',
      ownerName: user?.fullName || 'Demo User',
      plotNumber: values.plotNumber,
      regionId: region,
      regionName: selectedRegion?.name,
      latitude: 31.5,
      longitude: 35.9,
      areaDonums: parseFloat(values.area),
      slopePercent: parseFloat(values.slope),
      distanceToGridKm: parseFloat(values.distanceToGrid),
      avgSolarIrradiance: parseFloat(values.irradiance),
      elevationM: parseFloat(values.elevation),
    }, user?.token);
    setSubmitted(true);
    setToast({ type: 'success', text: '✅ Land submitted for verification!' });
    setTimeout(() => { setToast(null); setTab('submissions'); setSubmitted(false); setValues(Object.fromEntries(FIELDS.map(f=>[f,'']))); setFieldState(Object.fromEntries(FIELDS.map(f=>[f,{status:'idle',message:''}]))); }, 2000);
  };

  const fieldMeta = [
    { key: 'area', label: t('area'), suffix: 'Donums', placeholder: 'e.g. 25', type: 'number' },
    { key: 'slope', label: t('slope'), suffix: '%', placeholder: 'e.g. 4.5', type: 'number' },
    { key: 'distanceToGrid', label: t('distanceToGrid'), suffix: 'km', placeholder: 'e.g. 6', type: 'number' },
    { key: 'irradiance', label: t('irradiance'), suffix: 'kWh/m²/d', placeholder: 'e.g. 6.2', type: 'number' },
    { key: 'elevation', label: t('elevation'), suffix: 'm', placeholder: 'e.g. 800', type: 'number' },
  ];

  const getStepIndex = (status) => {
    if (status === 'Pending') return 0;
    if (status === 'Approved') return 1;
    if (status === 'Reserved') return 2;
    if (status === 'Contracting') return 3;
    return -1; // rejected
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="section-title">{t('landownerPortal')}</h2>
          <p className="section-sub">Enter your land details or track submission statuses.</p>
        </div>
        <div style={{ position: 'relative' }}>
          <span style={{ fontSize: 24 }}>🔔</span>
          {notifications.length > 0 && <div style={{ position: 'absolute', top: -5, right: -5, background: 'var(--red)', color: '#fff', borderRadius: '50%', width: 18, height: 18, fontSize: 11, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>{notifications.length}</div>}
        </div>
      </div>
      
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        <button className="btn btn-ghost btn-sm" style={{ borderRadius: '8px 8px 0 0', borderBottom: tab === 'submit' ? '2px solid var(--green)' : '2px solid transparent', color: tab === 'submit' ? 'var(--green)' : undefined }} onClick={() => setTab('submit')}>
          🏞️ Submit Land
        </button>
        <button className="btn btn-ghost btn-sm" style={{ borderRadius: '8px 8px 0 0', borderBottom: tab === 'submissions' ? '2px solid var(--green)' : '2px solid transparent', color: tab === 'submissions' ? 'var(--green)' : undefined }} onClick={() => setTab('submissions')}>
          📋 My Submissions
        </button>
      </div>

      {tab === 'submit' && (
        <>
          {submitted ? (
             <div style={{ textAlign: 'center', padding: 60 }}>
               <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
               <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--green)' }}>Land Submitted!</h2>
               <p className="text-muted" style={{ marginTop: 8 }}>Your parcel is pending deed verification. Redirecting...</p>
             </div>
          ) : (
            <div className="card" style={{ maxWidth: 640 }}>
              <div className="field-group">
                <label className="field-label">Plot Number</label>
                <div className="field-row">
                  <input
                    id="field-plotNumber"
                    type="text"
                    className={`field-input ${fieldState.plotNumber.status}`}
                    placeholder="e.g. 123/A/Ma'an"
                    value={values.plotNumber}
                    onChange={e => handleChange('plotNumber', e.target.value)}
                  />
                  <span className="field-status-icon">
                    {fieldState.plotNumber.status === 'valid' && '✅'}
                    {fieldState.plotNumber.status === 'invalid' && '❌'}
                    {fieldState.plotNumber.status === 'validating' && <span className="spinner" />}
                  </span>
                </div>
                {fieldState.plotNumber.status === 'invalid' && <span className="field-error">⚠ {fieldState.plotNumber.message}</span>}
              </div>

              <div className="field-group">
                <label className="field-label">{t('region')}</label>
                <select id="region-select" className="field-input" value={region} onChange={e => setRegion(e.target.value)}>
                  {REGIONS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>

              {fieldMeta.map(({ key, label, placeholder, type }) => {
                const state = fieldState[key];
                return (
                  <div key={key} className="field-group">
                    <label className="field-label">{label}</label>
                    <div className="field-row">
                      <input
                        id={`field-${key}`}
                        type={type}
                        step="any"
                        className={`field-input ${state.status}`}
                        placeholder={placeholder}
                        value={values[key]}
                        onChange={e => handleChange(key, e.target.value)}
                      />
                      <span className="field-status-icon">
                        {state.status === 'valid' && '✅'}
                        {state.status === 'invalid' && '❌'}
                        {state.status === 'validating' && <span className="spinner" />}
                      </span>
                    </div>
                    {state.status === 'valid' && <span className="field-success">✓ {t('validField')}</span>}
                    {state.status === 'invalid' && <span className="field-error">⚠ {state.message}</span>}
                  </div>
                );
              })}

              <button
                id="submit-land-btn"
                className="btn btn-primary w-full"
                style={{ justifyContent: 'center', marginTop: 8 }}
                disabled={!allValid || submitting}
                onClick={handleSubmit}
              >
                {submitting ? <><span className="spinner" style={{ width: 16, height: 16 }} /> {t('submitting')}</> : t('submitLand')}
              </button>
            </div>
          )}
        </>
      )}

      {tab === 'submissions' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {submissions.length === 0 ? <p className="text-muted">No submissions found.</p> : null}
          {submissions.map(sub => {
             const stepIdx = getStepIndex(sub.status);
             return (
              <div key={sub.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 18 }}>Plot: {sub.plotNumber || `#${sub.id.slice(0,6)}`}</strong>
                  <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                    📍 {sub.regionName} &nbsp;|&nbsp; 📐 {sub.areaDonums} Donums
                  </div>
                </div>

                {/* Status Timeline Stepper */}
                {sub.status !== 'Rejected' ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 12, position: 'relative' }}>
                    <div style={{ position: 'absolute', top: 12, left: 24, right: 24, height: 2, background: 'var(--border)', zIndex: 0 }}></div>
                    <div style={{ position: 'absolute', top: 12, left: 24, width: `${(stepIdx / 3) * 100}%`, height: 2, background: 'var(--green)', zIndex: 0, transition: 'width 0.5s fade' }}></div>
                    
                    {['Pending', 'Approved', 'Reserved', 'Contracting'].map((step, idx) => (
                      <div key={step} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1, width: 80 }}>
                        <div style={{ width: 24, height: 24, borderRadius: '50%', background: idx <= stepIdx ? 'var(--green)' : 'var(--bg-glass)', border: idx <= stepIdx ? 'none' : '2px solid var(--border)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#fff', fontSize: 12, marginBottom: 8 }}>
                          {idx < stepIdx ? '✓' : idx === stepIdx ? '●' : ''}
                        </div>
                        <span style={{ fontSize: 11, color: idx <= stepIdx ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: idx <= stepIdx ? 600 : 400 }}>{step}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="badge badge-red">Rejected</span>
                  </div>
                )}

                {sub.status === 'Rejected' && sub.rejectionReason && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', padding: 12, borderRadius: 8, fontSize: 14, color: 'var(--red)' }}>
                    <strong>Rejection Reason:</strong> {sub.rejectionReason}
                  </div>
                )}

                {(sub.status === 'Reserved' || sub.status === 'Contracting') && (
                   <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/contract/' + sub.id)}>
                     📄 Review Smart Contract
                   </button>
                )}
              </div>
             )
          })}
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
