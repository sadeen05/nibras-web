import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';

export default function Navbar({ onNav }) {
  const { user, logout } = useAuth();
  const { t, lang, toggle } = useLang();

  const roleClass = user?.role === 'Admin' ? 'admin' : user?.role === 'Investor' ? 'investor' : '';

  return (
    <nav className="navbar">
      <a className="navbar-brand" href="#" onClick={() => onNav?.('dashboard')}>
        <div className="logo-icon">🌿</div>
        <div>
          <span className="logo-text">{t('appName')}</span>
          <span className="logo-sub">{t('appTagline')}</span>
        </div>
      </a>
      <div className="navbar-actions">
        <button className="lang-toggle" onClick={toggle} id="lang-toggle">
          {lang === 'en' ? 'عربي' : 'English'}
        </button>
        {user && (
          <>
            <div className="user-chip">
              <span>👤</span>
              <span>{user.fullName}</span>
              <span className={`role-badge ${roleClass}`}>{user.role}</span>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={logout} id="logout-btn">
              {t('logout')}
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
