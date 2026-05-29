import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../lib/api';

export default function LoginPage() {
  const { login } = useAuth();
  const { t, lang, toggle } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const data = await api.post('/api/auth/login', { email, password });
      if (data.token) login(data);
      else setError(data.message || 'Login failed.');
    } catch { setError('Cannot connect to server. Make sure the backend is running.'); }
    finally { setLoading(false); }
  };

  const handleQuickLogin = async (role) => {
    setLoading(true); setError('');
    try {
      const data = await api.post('/api/auth/quick-login', { role });
      if (data.token) login(data);
      else setError(data.message || 'Quick login failed.');
    } catch { setError('Cannot connect to server.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div style={{ position: 'absolute', top: 20, right: 20 }}>
          <button className="lang-toggle" onClick={toggle}>{lang === 'en' ? 'عربي' : 'English'}</button>
        </div>

        <div className="login-logo">
          <h1>{t('appName')}</h1>
          <p>{t('appTagline')}</p>
        </div>

        <p className="text-muted" style={{ fontSize: 13, textAlign: 'center', marginBottom: 16 }}>{t('quickLogin')}</p>
        <div className="quick-logins">
          {['Admin', 'Landowner', 'Investor'].map(role => (
            <button key={role} className="quick-btn" onClick={() => handleQuickLogin(role)} disabled={loading}>
              <span>{role === 'Admin' ? '🏛️' : role === 'Landowner' ? '🏞️' : '💼'}</span>
              {t(`loginAs${role}`)}
            </button>
          ))}
        </div>

        <div className="divider">or sign in manually</div>

        <form onSubmit={handleLogin}>
          <div className="field-group">
            <label className="field-label">{t('email')}</label>
            <input id="email" className="field-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@nibras.jo" required />
          </div>
          <div className="field-group">
            <label className="field-label">{t('password')}</label>
            <input id="password" className="field-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Admin@123!" required />
          </div>
          {error && <div style={{ color: 'var(--red)', fontSize: 13, marginBottom: 12, padding: '10px 14px', background: 'rgba(239,68,68,0.08)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)' }}>⚠️ {error}</div>}
          <button id="login-btn" className="btn btn-primary w-full" type="submit" disabled={loading} style={{ justifyContent: 'center', width: '100%', marginTop: 4 }}>
            {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> {t('loading')}</> : t('login')}
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 20 }}>
          Demo credentials: admin@nibras.jo / Admin@123!
        </p>
      </div>
    </div>
  );
}
