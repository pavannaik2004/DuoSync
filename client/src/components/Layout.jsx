import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import StatusMessage from './StatusMessage';
import MuteToggle, { MusicToggle } from './MuteToggle';
import { useAuth } from '../context/useAuth';

export default function Layout() {
  const { status, user, guest, logout } = useAuth();
  const navigate = useNavigate();
  // Pages fade in when the first path segment changes; nested admin routes keep their layout.
  const section = useLocation().pathname.split('/')[1] || 'home';

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <>
      <div className="ambient" aria-hidden="true"><span /><span /><span /></div>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <Link to={status === 'anon' ? '/' : '/dashboard'} className="wordmark" aria-label="DuoSync home">
          <span className="wordmark-a">Duo</span><span className="wordmark-b">Sync</span>
        </Link>
        <nav aria-label="Main">
          {status === 'user' && (
            <>
              <NavLink to="/teams">My teams</NavLink>
              <NavLink to="/challenges">Challenges</NavLink>
              <NavLink to="/rankings">Rankings</NavLink>
              <NavLink to="/practice">Practice</NavLink>
              <NavLink to="/profile">Profile</NavLink>
              {user.roles.includes('admin') && <NavLink to="/admin">Admin</NavLink>}
              <span className="who" title="Signed in">{user.username}</span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>Log out</button>
            </>
          )}
          {status === 'guest' && (
            <>
              <NavLink to="/practice">Practice</NavLink>
              <NavLink to="/challenges">Challenges</NavLink>
              <span className="who" title="Playing as guest">{guest.nickname} (guest)</span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>Leave</button>
            </>
          )}
          {status === 'anon' && (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link className="btn btn-primary" to="/signup">Sign up</Link>
            </>
          )}
          <MusicToggle />
          <MuteToggle />
        </nav>
      </header>
      <main id="main" className="site-main" tabIndex={-1}>
        <Suspense fallback={<StatusMessage kind="loading" message="Loading…" />}>
          <div key={section} className="route-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
    </>
  );
}
