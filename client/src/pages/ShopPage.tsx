import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, RequestError } from '../api/client';
import type { Decision } from '../api/types';
import { REASONS } from '../reasons';

const USERS = Array.from({ length: 20 }, (_, i) => `user-${String(i + 1).padStart(3, '0')}`);
const CHECK_MS = 3000;
const TOTAL = '₹899';

function CheckoutDemo({ onePage }: { onePage: boolean }) {
  const [clicked, setClicked] = useState(false);

  return (
    <div className="checkout-demo">
      {!onePage && (
        <ol className="checkout-steps" aria-label="Checkout steps">
          <li aria-current="step">Delivery</li>
          <li>Payment</li>
          <li>Review</li>
        </ol>
      )}
      <label>
        Delivery address
        <input autoComplete="off" placeholder="12 Sample Road, Pune" />
      </label>
      {onePage && (
        <>
          <label>
            Payment method
            <select defaultValue="Cash on delivery">
              <option>Cash on delivery</option>
              <option>UPI (demo)</option>
            </select>
          </label>
          <div className="item order-total"><strong>Order total</strong><strong>{TOTAL}</strong></div>
        </>
      )}
      <button type="button" onClick={() => setClicked(true)}>
        {onePage ? 'Place order' : 'Continue'}
      </button>
      {clicked && <p>{onePage ? 'Demo only. No order was placed.' : 'Payment comes next. This demo stops at delivery.'}</p>}
    </div>
  );
}

function Checkout({ userId }: { userId: string }) {
  const [result, setResult] = useState<Decision | 'missing' | 'failed' | null>(null);

  useEffect(() => {
    let pending: AbortController | undefined;
    async function check() {
      if (pending) {
        pending.abort();
        setResult('failed');
      }
      const controller = new AbortController();
      pending = controller;
      try {
        const decision = await api.evaluateCheckout(userId, controller.signal);
        if (!controller.signal.aborted) setResult(decision);
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult(error instanceof RequestError && error.status === 404 ? 'missing' : 'failed');
        }
      } finally {
        if (pending === controller) pending = undefined;
      }
    }

    void check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      pending?.abort();
    };
  }, [userId]);

  const fallback = typeof result === 'string';
  const onePage = !!result && !fallback && result.enabled;
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        {result && (
          <>
            <h2>{onePage ? 'New one-page checkout' : 'Classic checkout'}</h2>
            {fallback ? (
              <p>{result === 'missing' ? 'The new-checkout flag is missing.' : 'The flag check failed.'} Using classic checkout until the next successful check.</p>
            ) : (
              <p>New checkout is {result.enabled ? 'on' : 'off'} for {userId} because {REASONS[result.reason]}.</p>
            )}
          </>
        )}
      </div>
      {result
        ? <CheckoutDemo key={onePage ? 'single' : 'classic'} onePage={onePage} />
        : <p>Checking checkout for {userId}…</p>}
    </>
  );
}

export function ShopPage() {
  const [userId, setUserId] = useState('user-001');
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">RolloutLab</Link>
        <Link to="/">Dashboard</Link>
      </header>
      <main className="shop">
        <h1>Sample shop</h1>
        <p>Choose a shopper to see how the <code>new-checkout</code> flag changes checkout.</p>
        <label>
          Shopper
          <select value={userId} onChange={(event) => setUserId(event.target.value)}>
            {USERS.map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
        <section>
          <h2>Your order</h2>
          <p className="item"><span>1 × Canvas tote</span><strong>{TOTAL}</strong></p>
        </section>
        <section className="checkout">
          <small>Demo only. Use a sample address. Nothing you enter is sent or saved.</small>
          <Checkout key={userId} userId={userId} />
          <small>Checks for saved changes every 3 seconds.</small>
        </section>
      </main>
    </>
  );
}
