import { Link, Route, Routes } from 'react-router';
import { FlagPage } from './pages/FlagPage';
import { FlagsPage } from './pages/FlagsPage';
import { LoginPage } from './pages/LoginPage';
import { ShopPage } from './pages/ShopPage';
import { useSession } from './session';

export function App() {
  return (
    <Routes>
      <Route path="/shop" element={<ShopPage />} />
      <Route path="*" element={<Dashboard />} />
    </Routes>
  );
}

function Dashboard() {
  const { session, setSession } = useSession();
  if (!session) return <LoginPage />;

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">RolloutLab</Link>
        <Link to="/shop">Sample shop</Link>
        <span className="account">{session.email}</span>
        <button className="quiet" onClick={() => setSession(null)}>Sign out</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<FlagsPage />} />
          <Route path="/flags/:key" element={<FlagPage />} />
          <Route path="*" element={<p>This page does not exist. <Link to="/">Go to all flags</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
