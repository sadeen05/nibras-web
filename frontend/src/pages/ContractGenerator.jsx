import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../lib/api';

const STEPS = ['Selection', 'AI Analysis', 'Preview & Clauses', 'Download PDF'];

export default function ContractGenerator() {
  const { user } = useAuth();
  const { t } = useLang();
  const [parcels, setParcels] = useState([]);
  const [step, setStep] = useState(0);
  const [selectedParcel, setSelectedParcel] = useState(null);
  const [investorName, setInvestorName] = useState(user?.fullName || 'Investor X');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analyzeText, setAnalyzeText] = useState('');

  useEffect(() => {
    api.get('/api/land').then(setParcels).catch(() => {});
  }, []);

  const analyzeMessages = [
    '🛰  Fetching satellite topography data...',
    '☀️  Analyzing 5 years of solar irradiance for this region...',
    '⚡  Calculating distance to nearest transmission line...',
    '🤖  Running ML.NET feasibility model...',
    '📄  Applying dynamic clause logic...',
    '✅  Contract ready!',
  ];

  const runAnalysis = async () => {
    setStep(1);
    setLoading(true);
    let i = 0;
    const interval = setInterval(() => {
      setAnalyzeText(analyzeMessages[i] || analyzeMessages[analyzeMessages.length - 1]);
      i++;
      if (i >= analyzeMessages.length) clearInterval(interval);
    }, 700);

    try {
      const data = await api.post('/api/contracts/generate', {
        parcelId: selectedParcel.id,
        investorName: investorName
      }, user?.token);
      setTimeout(() => {
        setResult(data);
        setStep(2);
        setLoading(false);
      }, analyzeMessages.length * 700 + 200);
    } catch {
      setLoading(false);
      setStep(0);
    }
  };

  return (
    <div>
      <h2 className="section-title">{t('contractEngine')}</h2>
      <p className="section-sub">Generate AI-powered lease agreements with auto-inserted smart clauses based on land data.</p>

      <div className="contract-steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`contract-step ${step === i ? 'active' : step > i ? 'done' : ''}`}>
            {step > i ? '✓ ' : `${i + 1}. `}{s}
          </div>
        ))}
      </div>

      {/* STEP 0: Selection */}
      {step === 0 && (
        <div className="card" style={{ maxWidth: 600 }}>
          <h3 style={{ marginBottom: 16, fontWeight: 700 }}>Select Land Parcel & Investor</h3>
          <div className="field-group">
            <label className="field-label">Land Parcel</label>
            <select id="parcel-select" className="field-input" onChange={e => setSelectedParcel(parcels.find(p => p.id === e.target.value))}>
              <option value="">— Choose a parcel —</option>
              {parcels.map(p => (
                <option key={p.id} value={p.id}>
                  #{p.id?.slice(-6)} — {p.regionName} | {p.areaDonums} Donums | Score: {p.feasibilityScore}/100
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Investor Name</label>
            <input id="investor-name" className="field-input" value={investorName} onChange={e => setInvestorName(e.target.value)} placeholder="Investor / Company Name" />
          </div>
          {selectedParcel && (
            <div style={{ background: 'var(--green-dim)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 8, padding: 14, marginBottom: 16, fontSize: 14 }}>
              <strong style={{ color: 'var(--green)' }}>Selected: </strong>
              {selectedParcel.regionName} | {selectedParcel.areaDonums} Donums | Slope: {selectedParcel.slopePercent}% | Grid: {selectedParcel.distanceToGridKm} km
            </div>
          )}
          <button id="generate-contract-btn" className="btn btn-primary" disabled={!selectedParcel || !investorName} onClick={runAnalysis}>
            🤖 {t('generateContract')}
          </button>
        </div>
      )}

      {/* STEP 1: Analysis */}
      {step === 1 && (
        <div className="card" style={{ maxWidth: 600, textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 48, marginBottom: 20 }}>🧠</div>
          <div className="analyze-bar" style={{ justifyContent: 'center', marginBottom: 24 }}>
            <span className="spinner" />
            <span style={{ fontSize: 14 }}>{analyzeText}</span>
          </div>
          <div style={{ background: 'linear-gradient(90deg, var(--green-dim), rgba(59,130,246,0.08), var(--green-dim))', backgroundSize: '200% auto', animation: 'shimmer 2s linear infinite', height: 4, borderRadius: 2 }} />
        </div>
      )}

      {/* STEP 2: Preview & Clauses */}
      {step === 2 && result && (
        <div className="card" style={{ maxWidth: 700 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div className="ai-score-ring" style={{ width: 80, height: 80, borderColor: result.score >= 80 ? 'var(--green)' : 'var(--amber)', flexShrink: 0 }}>
              <span className="ai-score-value" style={{ fontSize: 22, color: result.score >= 80 ? 'var(--green)' : 'var(--amber)' }}>{Math.round(result.score)}</span>
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 18 }}>Contract Preview</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Grade: <strong style={{ color: result.score >= 80 ? 'var(--green)' : 'var(--amber)' }}>{result.grade}</strong></div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Contract ID: {result.contractId?.slice(0, 8)}...</div>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <h4 style={{ marginBottom: 8, fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>STANDARD TERMS</h4>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              10-year renewable energy lease · Rent based on verified NEPCO tariff rates · Investor liability insurance required
            </p>
          </div>

          {result.clauses?.length > 0 && (
            <div>
              <h4 style={{ marginBottom: 10, fontSize: 14, fontWeight: 700, color: 'var(--amber)' }}>⚖️ AI-INSERTED SMART CLAUSES ({result.clauses.length})</h4>
              {result.clauses.map((c, i) => (
                <div key={i} className="clause-item">
                  <span style={{ color: 'var(--amber)', fontSize: 18, flexShrink: 0 }}>⚠</span>
                  <span style={{ fontSize: 13 }}>{c}</span>
                </div>
              ))}
            </div>
          )}
          {result.clauses?.length === 0 && (
            <div style={{ background: 'var(--green-dim)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 8, padding: 12, fontSize: 13 }}>
              ✅ No special clauses required — this parcel meets all standard criteria.
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <a
              id="download-pdf-btn"
              className="btn btn-primary"
              href={`http://localhost:5000${result.downloadUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setStep(3)}
            >
              📄 {t('download')}
            </a>
            <button className="btn btn-ghost" onClick={() => { setStep(0); setResult(null); setSelectedParcel(null); }}>
              New Contract
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Done */}
      {step === 3 && (
        <div className="card" style={{ maxWidth: 500, textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>📄</div>
          <h3 style={{ fontWeight: 800, color: 'var(--green)', marginBottom: 8 }}>Contract Generated!</h3>
          <p className="text-muted" style={{ fontSize: 14 }}>Your PDF has been downloaded. It includes a timestamp and unique contract ID for legal reference.</p>
          <button className="btn btn-primary mt-4" onClick={() => { setStep(0); setResult(null); setSelectedParcel(null); }}>
            Generate Another
          </button>
        </div>
      )}
    </div>
  );
}
