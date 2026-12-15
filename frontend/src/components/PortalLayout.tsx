import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ClipboardCheck, LayoutDashboard, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../auth';

export function PortalLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const isHr = user?.role === 'hr_admin';

  function handleSignOut() {
    signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <div className="brand-name">entrelacs</div>
            <div className="brand-caption">WELLBEING PORTAL</div>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {isHr ? (
            <NavLink
              to="/hr"
              aria-label="Overview"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <LayoutDashboard size={18} strokeWidth={1.8} />
              <span>Overview</span>
            </NavLink>
          ) : (
            <>
              <NavLink
                to="/employee"
                aria-label="My overview"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <LayoutDashboard size={18} strokeWidth={1.8} />
                <span>My overview</span>
              </NavLink>
              <NavLink
                to="/employee/assessment"
                aria-label="Check-in"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <ClipboardCheck size={18} strokeWidth={1.8} />
                <span>Check-in</span>
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-mini">
            <ShieldCheck size={17} />
            <div>
              <strong>Privacy first</strong>
              <span>{isHr ? 'Aggregate insights only' : 'Your answers stay private'}</span>
            </div>
          </div>
          <button
            className="profile-button"
            aria-label="Sign out"
            title="Sign out"
            onClick={handleSignOut}
            type="button"
          >
            <div className="avatar">
              <UserRound size={17} />
            </div>
            <div className="profile-copy">
              <strong>{user?.full_name}</strong>
              <span>{isHr ? 'HR administrator' : 'Employee'}</span>
            </div>
            <LogOut size={16} className="profile-logout" />
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-org">
            <span className="status-dot" />
            {user?.organization_name}
          </div>
          <div className="topbar-right">
            <span className="topbar-private">
              <ShieldCheck size={15} /> Private workspace
            </span>
            <span className="topbar-separator" />
            <span className="topbar-role">{isHr ? 'HR portal' : 'Employee portal'}</span>
          </div>
        </header>
        <main id="main-content" className="main-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>Fictional, non-clinical check-in</span>
          <span>Demonstration environment</span>
        </footer>
      </div>
    </div>
  );
}

export function BrandMark() {
  return (
    <div className="brand-mark brand-mark-large" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}
