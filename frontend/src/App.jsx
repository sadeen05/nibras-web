import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { useLang } from './context/LanguageContext';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import LandownerPortal from './pages/LandownerPortal';
import InvestorExplorer from './pages/InvestorExplorer';
import ContractReview from './pages/ContractReview';
import ContractGenerator from './pages/ContractGenerator';
import Navbar from './components/Navbar';

function DashboardLayout({ children, navItems, activeTab, setTab }) {
  const { t } = useLang();
  return (
    <div className="dash-layout">
      <aside className="dash-nav">
        {navItems.map(([id, icon, label]) => (
          <button
            key={id}
            id={`nav-${id}`}
            className={`dash-nav-item ${activeTab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <span>{icon}</span> {label}
          </button>
        ))}
      </aside>
      <main className="dash-content">{children}</main>
    </div>
  );
}

export default function App() {
  const { user, isAdmin, isLandowner, isInvestor } = useAuth();
  const { t } = useLang();
  const [tab, setTab] = useState('');

  if (!user) return <LoginPage />;

  // Set default tab on first render after login
  if (!tab) {
    if (isAdmin) setTab('criteria');
    else if (isLandowner) setTab('submit');
    else setTab('map');
    return null;
  }

  const adminNav = [
    ['criteria', '📋', t('criteria')],
    ['grid', '⚡', t('gridCapacity')],
    ['verify', '🔍', t('verifications')],
    ['audit', '📜', t('auditLog')],
  ];

  const landownerNav = [
    ['submit', '🏞️', t('submitLand')],
    ['contract', '📄', t('contractEngine')],
  ];

  const investorNav = [
    ['map', '🗺️', t('investorExplorer')],
    ['contract', '📄', t('contractEngine')],
  ];

  const navItems = isAdmin ? adminNav : isLandowner ? landownerNav : investorNav;

  const renderContent = () => {
    if (isAdmin) return <AdminDashboard defaultTab={tab} key={tab} />;
    if (tab === 'contract') return <ContractGenerator />;
    if (tab === 'submit') return <LandownerPortal />;
    if (tab === 'map') return <InvestorExplorer />;
    if (tab === 'review') return <ContractReview />;
    return null;
  };

  return (
    <div className="app-shell">
      <Navbar />
      <DashboardLayout navItems={navItems} activeTab={tab} setTab={setTab}>
        {renderContent()}
      </DashboardLayout>
    </div>
  );
}
