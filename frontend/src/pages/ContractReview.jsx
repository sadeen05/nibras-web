import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import ReactMarkdown from 'react-markdown';

export default function ContractReview() {
  const { id } = useParams(); // LandParcelId
  const { user } = useAuth();
  const navigate = useNavigate();
  const [contract, setContract] = useState(null);
  const [parcel, setParcel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    // Fetch parcel to verify permissions / state
    api.get(`/api/land/${id}`, user?.token)
      .then(p => {
        setParcel(p);
        if (p.status === 'Contracting' || p.status === 'Reserved') {
          // If contract exists, this will return it. If Reserved, this triggers generation.
          if (p.status === 'Reserved' && !contract) {
             setGenerating(true);
             api.post(`/api/land/${id}/draft-contract`, {}, user?.token)
               .then(c => { setContract(c); setGenerating(false); })
               .catch(() => setGenerating(false));
          } else {
             // Fetch existing if we didn't just generate
             // The draft endpoint returns existing if it already exists, so we just call it.
             api.post(`/api/land/${id}/draft-contract`, {}, user?.token)
               .then(c => { setContract(c); setLoading(false); })
               .catch(() => setLoading(false));
          }
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [id, user?.token]);

  if (loading || generating) {
    return (
      <div style={{ padding: 60, textAlign: 'center' }}>
        <div className="spinner" style={{ width: 40, height: 40, marginBottom: 16 }} />
        <h2 style={{ fontSize: 24, fontWeight: 700 }}>
          {generating ? 'AI is drafting the Smart Contract...' : 'Loading Analytics...'}
        </h2>
        <p className="text-muted">Analyzing technical specs and generating legal markdown...</p>
      </div>
    );
  }

  if (!contract || !parcel) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--red)' }}>Contract data unavailable.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>Contract Review</h2>
          <p className="text-muted" style={{ margin: 0 }}>Plot {parcel.plotNumber || `#${parcel.id.slice(0,6)}`} - {parcel.regionName}</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="btn btn-ghost" onClick={() => navigate(-1)}>Back</button>
          <button className="btn btn-primary" onClick={() => alert("Digital Signature sequence initiated.")}>
            ✍️ Sign Digital Contract
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, flex: 1, minHeight: 0 }}>
        {/* Left Side: AI Data Insights */}
        <div className="card" style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
          <h3 style={{ fontSize: 18, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>Technical Insights</h3>
          
          <div style={{ background: 'var(--bg-glass)', padding: 16, borderRadius: 8 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>AI Predicted Annual Yield</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--green)' }}>
              {Math.round(contract.yieldMWh).toLocaleString()} <span style={{ fontSize: 16 }}>MWh</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ background: 'var(--bg-glass)', padding: 12, borderRadius: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Area</div>
              <div style={{ fontWeight: 600 }}>{parcel.areaDonums} Donums</div>
            </div>
            <div style={{ background: 'var(--bg-glass)', padding: 12, borderRadius: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Irradiance</div>
              <div style={{ fontWeight: 600 }}>{parcel.avgSolarIrradiance} kWh</div>
            </div>
            <div style={{ background: 'var(--bg-glass)', padding: 12, borderRadius: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Grid Proxy</div>
              <div style={{ fontWeight: 600 }}>{parcel.distanceToGridKm} km</div>
            </div>
            <div style={{ background: 'var(--bg-glass)', padding: 12, borderRadius: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Slope</div>
              <div style={{ fontWeight: 600 }}>{parcel.slopePercent}%</div>
            </div>
          </div>

          <div style={{ marginTop: 'auto', background: 'rgba(245, 158, 11, 0.1)', padding: 16, borderRadius: 8, borderLeft: '4px solid var(--amber)' }}>
            <strong style={{ display: 'block', marginBottom: 4, color: 'var(--amber)' }}>Balanced Rights Applied</strong>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
              This contract has been AI-drafted strictly to protect the landowner's property boundaries while ensuring the investor's unhindered technical access to the grid.
            </p>
          </div>
        </div>

        {/* Right Side: Markdown Scrollable Contract */}
        <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--bg-glass)', padding: '12px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
            <span>Legal Document Preview</span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Generated by OpenRouter AI</span>
          </div>
          <div style={{ padding: 24, overflowY: 'auto', fontFamily: 'serif', fontSize: 15, lineHeight: 1.6, flex: 1, color: '#e5e7eb' }}>
            <ReactMarkdown>{contract.markdownContent || ''}</ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}
