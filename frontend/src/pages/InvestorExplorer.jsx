import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, useMap } from 'react-leaflet';
import * as signalR from '@microsoft/signalr';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../lib/api';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix default marker icons for Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Simplified Jordan governorate boundaries (GeoJSON polygons)
const JORDAN_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { regionId: 'maan' }, geometry: { type: 'Polygon', coordinates: [[[36.0,29.5],[37.5,29.5],[37.5,30.9],[36.0,30.9],[36.0,29.5]]] } },
    { type: 'Feature', properties: { regionId: 'aqaba' }, geometry: { type: 'Polygon', coordinates: [[[34.8,29.3],[36.0,29.3],[36.0,29.9],[34.8,29.9],[34.8,29.3]]] } },
    { type: 'Feature', properties: { regionId: 'mafraq' }, geometry: { type: 'Polygon', coordinates: [[[36.0,32.0],[38.0,32.0],[38.0,33.0],[36.0,33.0],[36.0,32.0]]] } },
    { type: 'Feature', properties: { regionId: 'amman' }, geometry: { type: 'Polygon', coordinates: [[[35.6,31.7],[36.3,31.7],[36.3,32.2],[35.6,32.2],[35.6,31.7]]] } },
    { type: 'Feature', properties: { regionId: 'zarqa' }, geometry: { type: 'Polygon', coordinates: [[[35.9,31.9],[36.6,31.9],[36.6,32.3],[35.9,32.3],[35.9,31.9]]] } },
    { type: 'Feature', properties: { regionId: 'irbid' }, geometry: { type: 'Polygon', coordinates: [[[35.5,32.3],[36.2,32.3],[36.2,32.7],[35.5,32.7],[35.5,32.3]]] } },
    { type: 'Feature', properties: { regionId: 'karak' }, geometry: { type: 'Polygon', coordinates: [[[35.4,30.9],[36.3,30.9],[36.3,31.5],[35.4,31.5],[35.4,30.9]]] } },
    { type: 'Feature', properties: { regionId: 'tafileh' }, geometry: { type: 'Polygon', coordinates: [[[35.3,30.5],[36.0,30.5],[36.0,30.9],[35.3,30.9],[35.3,30.5]]] } },
    { type: 'Feature', properties: { regionId: 'balqa' }, geometry: { type: 'Polygon', coordinates: [[[35.5,31.5],[36.2,31.5],[36.2,31.9],[35.5,31.9],[35.5,31.5]]] } },
    { type: 'Feature', properties: { regionId: 'madaba' }, geometry: { type: 'Polygon', coordinates: [[[35.6,31.4],[36.1,31.4],[36.1,31.7],[35.6,31.7],[35.6,31.4]]] } },
    { type: 'Feature', properties: { regionId: 'jarash' }, geometry: { type: 'Polygon', coordinates: [[[35.7,32.2],[36.0,32.2],[36.0,32.4],[35.7,32.4],[35.7,32.2]]] } },
    { type: 'Feature', properties: { regionId: 'ajloun' }, geometry: { type: 'Polygon', coordinates: [[[35.6,32.3],[35.9,32.3],[35.9,32.5],[35.6,32.5],[35.6,32.3]]] } },
  ]
};

const REGIONS = [
  { id: 'maan', name: "Ma'an" }, { id: 'mafraq', name: 'Mafraq' },
  { id: 'aqaba', name: 'Aqaba' }, { id: 'amman', name: 'Amman' },
  { id: 'zarqa', name: 'Zarqa' }, { id: 'irbid', name: 'Irbid' },
  { id: 'balqa', name: 'Al-Balqa' }, { id: 'karak', name: 'Karak' },
  { id: 'tafileh', name: 'Tafileh' }, { id: 'madaba', name: 'Madaba' },
  { id: 'jarash', name: 'Jarash' }, { id: 'ajloun', name: 'Ajloun' },
];

const statusColor = (s) => s === 'Green' ? '#22c55e' : s === 'Amber' ? '#f59e0b' : '#ef4444';

export default function InvestorExplorer() {
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [grid, setGrid] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [filterRegion, setFilterRegion] = useState('');
  const [selected, setSelected] = useState(null);
  const [aiScore, setAiScore] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [toast, setToast] = useState(null);
  const [key, setKey] = useState(0); // force GeoJSON re-render

  useEffect(() => {
    api.get('/api/grid').then(setGrid).catch(() => {});
    
    // Connect to validation hub
    const hub = new signalR.HubConnectionBuilder()
      .withUrl('http://localhost:5000/hubs/validation')
      .withAutomaticReconnect()
      .build();

    hub.on('GridCapacityUpdated', async () => {
      const updated = await api.get('/api/grid');
      setGrid(updated);
      setKey(k => k + 1);
      setToast({ type: 'warning', text: '⚡ Grid capacity updated — map refreshed.' });
      setTimeout(() => setToast(null), 4000);
    });
    hub.start().catch(() => {});

    // Listen for Workflow hub marketplace updates
    const wfHub = new signalR.HubConnectionBuilder()
      .withUrl(`http://localhost:5000/hubs/workflow`)
      .withAutomaticReconnect()
      .build();

    wfHub.on('MarketplaceUpdated', async () => {
      api.get(`/api/land/approved${filterRegion ? '?regionId=' + filterRegion : ''}`)
        .then(setParcels)
        .catch(() => {});
    });
    wfHub.start().catch(() => {});

    return () => { hub.stop(); wfHub.stop(); };
  }, []);

  useEffect(() => {
    // Fetch approved parcels with optional region filter
    api.get(`/api/land/approved${filterRegion ? '?regionId=' + filterRegion : ''}`)
      .then(setParcels)
      .catch(() => {});
  }, [filterRegion]);

  const getRegionStatus = (regionId) =>
    grid.find(g => g.regionId === regionId)?.status || 'Amber';

  const styleFeature = (feature) => {
    const status = getRegionStatus(feature.properties.regionId);
    const color = statusColor(status);
    return {
      fillColor: color,
      fillOpacity: 0.25,
      color: color,
      weight: 2,
      opacity: filterRegion && filterRegion !== feature.properties.regionId ? 0.2 : 0.7,
    };
  };

  const handleParcelClick = async (parcel) => {
    setSelected(parcel);
    setAiScore(null);
    setScoring(true);
    try {
      const score = await api.post('/api/feasibility/score', {
        areaDonums: parcel.areaDonums,
        slopePercent: parcel.slopePercent,
        distanceToGridKm: parcel.distanceToGridKm,
        avgSolarIrradiance: parcel.avgSolarIrradiance,
        elevationM: parcel.elevationM,
      });
      setAiScore(score);
    } catch { setAiScore(parcel.feasibilityScore ? { score: parcel.feasibilityScore, grade: parcel.feasibilityGrade, reasons: [] } : null); }
    finally { setScoring(false); }
  };

  const handleExpressInterest = async () => {
    if (!selected) return;
    try {
      await api.post(`/api/land/${selected.id}/express-interest`, {}, user?.token);
      setToast({ type: 'success', text: `✅ Reserved Plot ${selected.plotNumber}. Initiating Smart Contract phase.` });
      setParcels(prev => prev.filter(p => p.id !== selected.id));
      setTimeout(() => {
          navigate('/contract/' + selected.id);
      }, 1500);
    } catch {
      setToast({ type: 'error', text: 'Failed to reserve parcel.' });
    }
  };

  return (
    <div>
      <h2 className="section-title">{t('investorExplorer')}</h2>
      <p className="section-sub">Live heatmap of Jordan's 12 governorates — green regions have available grid capacity. Browse approved parcels ready for investment.</p>

      <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        {[['Green', '🟢', 'High Capacity (>60% free)'], ['Amber', '🟡', 'Moderate (30–60% free)'], ['Red', '🔴', 'Saturated (<30% free)']].map(([s, icon, label]) => (
          <div key={s} className="badge" style={{ gap: 6 }}>{icon} {label}</div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 24, height: 600 }}>
        {/* MAP CONTAINER (Left) */}
        <div style={{ flex: 1, position: 'relative' }}>
          <div className="map-wrapper" style={{ height: '100%' }}>
            <MapContainer center={[31.5, 36.5]} zoom={7} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; CartoDB'
              />
              <GeoJSON key={key + filterRegion} data={JORDAN_GEOJSON} style={styleFeature} />
              {parcels.map(p => (
                <Marker key={p.id} position={[p.latitude, p.longitude]}>
                  <Popup>
                    <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 180 }}>
                      <strong>{p.plotNumber || 'Un-numbered'}</strong> | {p.regionName}<br />
                      Area: {p.areaDonums} Donums<br />
                      Score: {p.feasibilityScore}/100<br />
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: 8, fontSize: 12 }}
                        onClick={() => handleParcelClick(p)}
                      >
                        Full Analysis
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          {/* AI Score Sidebar Overflow Layer */}
          {selected && (
            <div className="map-sidebar">
              <div className="card-header">
                <span className="card-title">Plot {selected.plotNumber || `#${selected.id?.slice(-6)}`}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>✕</button>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                <div>📍 {selected.regionName}</div>
                <div>📐 {selected.areaDonums} Donums</div>
                <div>⛰ Slope: {selected.slopePercent}%</div>
                <div>⚡ Grid: {selected.distanceToGridKm} km</div>
              </div>

              {scoring && (
                <div className="analyze-bar">
                  <span className="spinner" />
                  <span style={{ fontSize: 12 }}>{t('analyzing')}</span>
                </div>
              )}

              {aiScore && (
                <div className="ai-score-display" style={{ padding: 0 }}>
                  <div className="ai-score-ring" style={{ borderColor: aiScore.score >= 80 ? 'var(--green)' : aiScore.score >= 60 ? 'var(--amber)' : 'var(--red)' }}>
                    <span className="ai-score-value" style={{ color: aiScore.score >= 80 ? 'var(--green)' : aiScore.score >= 60 ? 'var(--amber)' : 'var(--red)' }}>{Math.round(aiScore.score)}</span>
                    <span className="ai-score-label">/100</span>
                  </div>
                  <div className="ai-grade" style={{ color: aiScore.score >= 80 ? 'var(--green)' : aiScore.score >= 60 ? 'var(--amber)' : 'var(--red)' }}>{aiScore.grade}</div>
                  <div className="ai-reasons">
                    {aiScore.reasons?.map((r, i) => (
                      <div key={i} className={`reason-pill ${r.direction}`}>{r.direction === 'positive' ? '↑' : '↓'} {r.factor} {r.impact}</div>
                    ))}
                  </div>
                  <button className="btn btn-primary w-full mt-4" style={{ justifyContent: 'center', fontSize: 13 }} onClick={handleExpressInterest}>{t('expressInterest')}</button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* BROWSE PANEL (Right) */}
        <div style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <select 
            className="field-input" 
            value={filterRegion} 
            onChange={(e) => setFilterRegion(e.target.value)}
            style={{ fontWeight: 600 }}
          >
            <option value="">🗺️ All Regions</option>
            {REGIONS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>

          <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 4 }}>
            {parcels.length === 0 ? <p className="text-muted" style={{ textAlign: 'center', marginTop: 24 }}>No approved parcels in this region.</p> : null}
            
            {parcels.map(p => {
              const scoreC = p.feasibilityScore >= 80 ? 'green' : p.feasibilityScore >= 60 ? 'amber' : 'red';
              return (
                <div 
                  key={p.id} 
                  className="card" 
                  style={{ cursor: 'pointer', padding: 16, borderColor: selected?.id === p.id ? 'var(--green)' : 'var(--border)' }}
                  onClick={() => handleParcelClick(p)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>Plot: {p.plotNumber || `#${p.id.slice(0,6)}`}</strong>
                    <span style={{ fontSize: 13, fontWeight: 700, color: `var(--${scoreC})`, background: `rgba(var(--${scoreC}), 0.1)`, padding: '2px 8px', borderRadius: 12 }}>
                      {p.feasibilityScore}/100
                    </span>
                  </div>
                  
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                    📍 {p.regionName} | 📐 {p.areaDonums} Donums<br />
                    ⛰ Slope: {p.slopePercent}% | ⚡ {p.distanceToGridKm} km
                  </div>
                  
                  <button className="btn btn-ghost btn-sm w-full" style={{ justifyContent: 'center' }} onClick={(e) => { e.stopPropagation(); handleParcelClick(p); }}>
                    Full Analysis
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>{toast.text}</div>
        </div>
      )}
    </div>
  );
}
