import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loading, ErrorState, EmptyState } from '../../components/admin/AdminShell';
import { toast, errMsg } from '../../components/Toast';
import { donationService } from '../../services/donationService';
import { orderService, runCashfreePayment } from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES } from '../../constants/categories';
import { inr } from '../../utils/format';

// WHERE USED: /donate — public donation route in App.jsx (About page CTA,
// customer dashboard "Crafts supported" card).
// HOW USED: loads public impact totals via donationService.getAll(); the form
// records a gift with donationService.create() and, when "Pay online" is
// selected, runs Cashfree through runCashfreePayment() from orderService;
// requires AuthContext sign-in and shows a receipt card after giving.

const PRESETS = [100, 250, 500, 1000, 2500];

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Donate() {
  const { isAuthenticated, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [impact, setImpact] = useState({ loading: true, error: null, totalAmount: null, total: 0, donations: [] });

  const [amount, setAmount] = useState(500);
  const [amountError, setAmountError] = useState(null);
  const [craftType, setCraftType] = useState('');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [payOnline, setPayOnline] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  // WHERE USED: on mount and the "Try again" button in the impact panel.
  // HOW USED: fetches recent donations + raised totals for the hero stats and
  // "Recent gifts" feed.
  const loadImpact = useCallback(async () => {
    setImpact((prev) => ({ ...prev, loading: true, error: null }));
    try {
      // QUERY: main — public donation feed (latest 6) with aggregate totals.
      const res = await donationService.getAll({ page: 1, limit: 6 });
      setImpact({
        loading: false,
        error: null,
        totalAmount: res.data.totalAmount ?? null,
        total: res.data.total ?? 0,
        donations: res.data.donations || [],
      });
    } catch (err) {
      setImpact((prev) => ({ ...prev, loading: false, error: errMsg(err, 'Failed to load donation totals') }));
    }
  }, []);

  useEffect(() => {
    loadImpact();
  }, [loadImpact]);

  useEffect(() => {
    const returnedOrderId = searchParams.get('cashfree_order_id');
    const referenceId = searchParams.get('reference_id');
    if (!returnedOrderId || !referenceId) return undefined;

    let active = true;
    const verifyReturnedPayment = async () => {
      try {
        const response = await orderService.verifyPayment({
          referenceType: 'donation',
          referenceId
        });
        if (!active) return;
        const donation = response.data.donation;
        setReceipt({
          amount: donation.amount,
          craftType: donation.craftType || null,
          id: donation._id,
          status: donation.paymentStatus
        });
        toast.success('Thank you — your donation payment was completed!');
        loadImpact();
      } catch (err) {
        if (active) toast.error(errMsg(err, 'Payment is not confirmed yet.'));
      } finally {
        if (active) {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('cashfree_order_id');
          nextParams.delete('reference_id');
          setSearchParams(nextParams, { replace: true });
        }
      }
    };

    verifyReturnedPayment();
    return () => {
      active = false;
    };
  }, [loadImpact, searchParams, setSearchParams]);

  // HOW USED: preset amount buttons and the custom amount input both go through
  // here, clearing any amount error.
  const chooseAmount = (value) => {
    setAmount(value);
    setAmountError(null);
  };

  // WHERE USED: donation form submit ("Donate & Pay" / "Record Pledge").
  // HOW USED: validates amount + sign-in, creates the donation, optionally runs
  // the Cashfree payment (falling back to a pending pledge), shows the receipt
  // and refreshes the impact totals.
  const submit = async (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 1) {
      setAmountError('Enter an amount of at least ₹1.');
      toast.error('Enter an amount of at least ₹1.');
      return;
    }
    if (!isAuthenticated) {
      toast.error('Sign in to record a donation.');
      return;
    }

    setAmountError(null);
    setSubmitting(true);
    try {
      const payload = { amount: value, isAnonymous };
      if (craftType) payload.craftType = craftType;
      if (message.trim()) payload.message = message.trim();

      // QUERY: main — record the donation pledge/gift for the signed-in user.
      const res = await donationService.create(payload);
      const created = res.data.donation;
      let status = created?.paymentStatus || 'pending';

      if (payOnline && created?._id) {
        try {
          // QUERY: main — open Cashfree and verify payment against the donation.
          const verified = await runCashfreePayment({
            referenceType: 'donation',
            referenceId: created._id,
            description: 'CraftVeda Heritage Preservation Donation',
            user,
          });
          status = verified.donation?.paymentStatus || 'completed';
          toast.success('Thank you — your donation payment was completed!');
        } catch (payErr) {
          const raw = errMsg(payErr, 'Payment could not be completed');
          if (/online payments are not configured/i.test(raw)) {
            toast.error('Online payments are not configured on this server; your pledge was saved as pending.');
          } else {
            toast.error(`${raw} Your pledge was saved as pending.`);
          }
        }
      } else {
        toast.success('Thank you — your donation pledge has been recorded.');
      }

      setReceipt({
        amount: created?.amount ?? value,
        craftType: created?.craftType || craftType || null,
        id: created?._id,
        status,
      });
      setMessage('');
      loadImpact();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to record your donation'));
    } finally {
      setSubmitting(false);
    }
  };

  // WHERE USED: "Make another donation" button on the receipt card.
  // HOW USED: clears the receipt and resets all form fields to defaults.
  const reset = () => {
    setReceipt(null);
    setAmount(500);
    setCraftType('');
    setMessage('');
    setIsAnonymous(false);
    setAmountError(null);
  };

  return (
    <div className="min-h-screen overflow-hidden bg-cream">
      <section className="relative isolate min-h-[500px] overflow-hidden bg-ink text-white sm:min-h-[560px]">
        <img
          src="/images/stories/journal-hero-ruma-devi.jpg"
          alt="An artisan at work in her village"
          className="absolute inset-0 h-full w-full object-cover object-[center_38%] sm:object-[center_32%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-ink/20" />
        <div className="relative mx-auto flex min-h-[500px] max-w-7xl items-end px-4 pb-12 pt-20 sm:min-h-[560px] sm:px-8 sm:pb-16 lg:items-center">
          <div className="max-w-3xl">
            <p className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-saffron">
              <span className="h-px w-8 bg-saffron" />
              CraftVeda · Preserve heritage
            </p>
            <h1 className="max-w-2xl font-display text-4xl font-semibold leading-[1.08] text-white sm:text-5xl lg:text-7xl">
              Keep the craft alive.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/80 sm:text-lg sm:leading-8">
              Behind every handmade piece is a maker, a tradition, and a story worth carrying forward.
              Your support helps those stories find a future.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#donation-form"
                className="inline-flex items-center gap-3 rounded-sm bg-saffron px-6 py-3.5 text-sm font-bold text-ink shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Make a contribution <span aria-hidden="true">→</span>
              </a>
              <a
                href="#community-impact"
                className="rounded-sm border border-white/35 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                See our community
              </a>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/20 pt-6">
              <div>
                <p className="font-display text-2xl font-semibold text-white sm:text-3xl">
                  {impact.loading ? '…' : impact.totalAmount === null ? '—' : inr(impact.totalAmount)}
                </p>
                <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-white/65">Raised together</p>
              </div>
              <div className="hidden h-12 w-px bg-white/20 sm:block" />
              <div>
                <p className="font-display text-2xl font-semibold text-white sm:text-3xl">
                  {impact.loading ? '…' : impact.total}
                </p>
                <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-white/65">Community gifts</p>
              </div>
            </div>
          </div>
        </div>
        <span className="absolute bottom-8 right-8 hidden font-display text-8xl italic text-white/10 lg:block" aria-hidden="true">
          विरासत
        </span>
      </section>

      <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)] lg:gap-10">
        <section id="donation-form" className="scroll-mt-24 rounded-2xl border border-ink/8 bg-white p-5 shadow-xl shadow-ink/5 sm:p-8 lg:p-9">
          {receipt ? (
            <div className="py-8 text-center sm:py-12" role="status" aria-live="polite">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-moss-soft text-3xl text-moss" aria-hidden="true">
                ✓
              </span>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-moss">Your kindness matters</p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-ink sm:text-4xl">Thank you for giving.</h2>
              <p className="mx-auto mt-4 max-w-md leading-7 text-ink-soft">
                Your donation of <strong className="text-ink">{inr(receipt.amount)}</strong> has been{' '}
                {receipt.status === 'completed' ? 'completed' : 'recorded as pending'}
                {receipt.craftType ? ` for ${receipt.craftType} crafts` : ''}.
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-faint">
                {receipt.status === 'completed'
                  ? 'Your contribution is now reflected in the live impact total.'
                  : 'Pending pledges appear in the public impact feed once payment is completed or verified by an admin.'}
              </p>
              {receipt.id && (
                <p className="mt-4 text-xs text-ink-faint">
                  Reference <span className="font-mono text-ink-soft">{receipt.id}</span>
                </p>
              )}
              <button
                onClick={reset}
                className="mt-8 rounded-sm bg-terracotta px-6 py-3 font-semibold text-white transition hover:bg-terracotta-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              >
                Make another donation
              </button>
            </div>
          ) : (
            <>
              <div className="mb-7 border-b border-ink/8 pb-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-dark">Your contribution</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-ink sm:text-4xl">Give what feels right.</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
                  Every gift is a gesture of support for India’s living craft traditions.
                </p>
              </div>

              {!isAuthenticated ? (
                <div className="mb-7 flex flex-col gap-3 rounded-xl border border-saffron/35 bg-saffron-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-6 text-ink-soft">
                    Sign in to donate and keep a record of your contribution.
                  </p>
                  <Link
                    to="/auth"
                    className="inline-flex shrink-0 items-center justify-center rounded-sm bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ink-soft"
                  >
                    Sign in to continue
                  </Link>
                </div>
              ) : (
                <div className="mb-7 flex items-center gap-3 rounded-xl bg-cream px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-terracotta-soft text-sm font-bold text-terracotta-dark" aria-hidden="true">
                    {user?.name?.trim()?.charAt(0)?.toUpperCase() || 'C'}
                  </span>
                  <p className="text-sm text-ink-soft">
                    Giving as <strong className="text-ink">{user?.name}</strong>
                  </p>
                </div>
              )}

              <form onSubmit={submit} className="space-y-7">
                <fieldset>
                  <legend className="mb-3 text-sm font-semibold text-ink">Choose an amount</legend>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {PRESETS.map((preset) => {
                      const selected = Number(amount) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => chooseAmount(preset)}
                          className={`rounded-lg border px-4 py-3.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                            selected
                              ? 'border-terracotta bg-terracotta text-white shadow-md shadow-terracotta/15'
                              : 'border-ink/10 bg-white text-ink hover:border-terracotta/50 hover:bg-cream'
                          }`}
                        >
                          {inr(preset)}
                        </button>
                      );
                    })}
                    <label className={`flex items-center gap-2 rounded-lg border px-3 transition focus-within:ring-2 focus-within:ring-terracotta/30 sm:col-span-1 ${
                      !PRESETS.includes(Number(amount)) ? 'border-terracotta bg-terracotta-soft/50' : 'border-ink/10 bg-cream/70'
                    }`}>
                      <span className="text-sm font-semibold text-ink-soft">₹</span>
                      <input
                        id="donation-amount"
                        type="number"
                        min="1"
                        step="1"
                        value={amount}
                        onChange={(e) => chooseAmount(e.target.value === '' ? '' : Number(e.target.value))}
                        className="min-w-0 w-full bg-transparent py-3 text-sm font-semibold text-ink outline-none"
                        placeholder="Other amount"
                        aria-label="Custom donation amount in rupees"
                        aria-invalid={Boolean(amountError)}
                        aria-describedby={amountError ? 'donation-amount-error' : undefined}
                      />
                    </label>
                  </div>
                  {amountError && <p id="donation-amount-error" className="mt-2 text-sm text-clay-red">{amountError}</p>}
                </fieldset>

                <div className="grid gap-5 sm:grid-cols-2">
                  <label htmlFor="donation-craft" className="block text-sm font-semibold text-ink">
                    Support a craft <span className="font-normal text-ink-faint">(optional)</span>
                    <select
                      id="donation-craft"
                      value={craftType}
                      onChange={(e) => setCraftType(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-ink/12 bg-white px-3.5 py-3 font-normal text-ink shadow-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    >
                      <option value="">All craft traditions</option>
                      {CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value}>{cat.label}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <label className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-ink/10 bg-cream/70 px-4 py-3.5 text-sm text-ink-soft transition hover:border-terracotta/30">
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="h-4 w-4 accent-terracotta"
                      />
                      <span>
                        <span className="block font-semibold text-ink">Give anonymously</span>
                        <span className="mt-0.5 block text-xs text-ink-faint">Hide your name from the public feed</span>
                      </span>
                    </label>
                  </div>
                </div>

                <label htmlFor="donation-message" className="block text-sm font-semibold text-ink">
                  Leave a note <span className="font-normal text-ink-faint">(optional)</span>
                  <textarea
                    id="donation-message"
                    className="mt-2 w-full rounded-lg border border-ink/12 px-4 py-3 font-normal text-ink shadow-sm outline-none transition placeholder:text-ink-faint/70 focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    rows="3"
                    maxLength={500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share a few words of encouragement..."
                  />
                  <span className="mt-1 block text-right text-xs font-normal text-ink-faint">{message.length}/500</span>
                </label>

                <fieldset>
                  <legend className="mb-3 text-sm font-semibold text-ink">How would you like to give?</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      aria-pressed={payOnline}
                      onClick={() => setPayOnline(true)}
                      className={`rounded-xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                        payOnline ? 'border-terracotta bg-terracotta-soft/45 ring-1 ring-terracotta/20' : 'border-ink/10 hover:border-terracotta/35'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">Pay online</span>
                        <span className={`h-4 w-4 rounded-full border-4 ${payOnline ? 'border-terracotta bg-white' : 'border-ink/20'}`} aria-hidden="true" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-ink-faint">Continue securely with Cashfree</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={!payOnline}
                      onClick={() => setPayOnline(false)}
                      className={`rounded-xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                        !payOnline ? 'border-terracotta bg-terracotta-soft/45 ring-1 ring-terracotta/20' : 'border-ink/10 hover:border-terracotta/35'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">Record a pledge</span>
                        <span className={`h-4 w-4 rounded-full border-4 ${!payOnline ? 'border-terracotta bg-white' : 'border-ink/20'}`} aria-hidden="true" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-ink-faint">Arrange payment later or offline</span>
                    </button>
                  </div>
                </fieldset>

                <div className="border-t border-ink/8 pt-5">
                  <button
                    type="submit"
                    disabled={submitting || !isAuthenticated}
                    className="group flex w-full items-center justify-center gap-3 rounded-sm bg-terracotta px-5 py-4 text-base font-bold text-white shadow-lg shadow-terracotta/15 transition hover:-translate-y-0.5 hover:bg-terracotta-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {submitting
                      ? 'Processing…'
                      : payOnline
                        ? `Donate & Pay ${inr(Number(amount) || 0)}`
                        : `Record Pledge of ${inr(Number(amount) || 0)}`}
                    {!submitting && <span aria-hidden="true">→</span>}
                  </button>
                  <p className="mt-3 text-center text-xs leading-5 text-ink-faint">
                    {payOnline
                      ? 'You’ll continue to Cashfree to complete your contribution.'
                      : 'Your pledge will be saved to your CraftVeda account.'}
                  </p>
                </div>
              </form>
            </>
          )}
        </section>

        <aside id="community-impact" className="scroll-mt-24 space-y-5 lg:sticky lg:top-6">
          <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-terracotta to-terracotta-dark p-6 text-white shadow-xl shadow-terracotta/15 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">A community in action</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-white">Every gift carries a story forward.</h2>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <p className="font-display text-2xl font-semibold text-white">
                  {impact.loading ? '…' : impact.totalAmount === null ? '—' : inr(impact.totalAmount)}
                </p>
                <p className="mt-1 text-xs text-white/75">Raised so far</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <p className="font-display text-2xl font-semibold text-white">
                  {impact.loading ? '…' : impact.total}
                </p>
                <p className="mt-1 text-xs text-white/75">Gifts shared</p>
              </div>
            </div>
            {impact.error && (
              <div className="mt-4 rounded-lg border border-white/20 bg-black/10 p-3 text-sm text-white/90">
                <p>Live totals are temporarily unavailable.</p>
                <button onClick={loadImpact} className="mt-2 font-semibold underline underline-offset-2">
                  Try again
                </button>
              </div>
            )}
            <p className="mt-5 text-sm leading-6 text-white/80">
              Your generosity helps keep traditional skills visible, valued, and part of everyday life.
            </p>
          </section>

          <section className="rounded-2xl border border-ink/8 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-terracotta-dark">Shared by the community</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">Recent gifts</h2>
              </div>
              {!impact.loading && !impact.error && (
                <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-ink-soft">
                  {impact.total} total
                </span>
              )}
            </div>
            <div className="mt-5">
              {impact.loading && <Loading />}
              {!impact.loading && impact.error && <ErrorState message={impact.error} />}
              {!impact.loading && !impact.error && impact.donations.length === 0 && (
                <EmptyState message="Be the first to share a gift with the craft community." />
              )}
              {!impact.loading && !impact.error && impact.donations.length > 0 && (
                <ul className="divide-y divide-ink/8">
                  {impact.donations.map((donation) => (
                    <li key={donation._id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-saffron-soft text-sm font-bold text-saffron-dark" aria-hidden="true">
                        {donation.isAnonymous ? '✦' : (donation.donor?.name || 'S').trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-ink">
                            {donation.isAnonymous ? 'Anonymous supporter' : donation.donor?.name || 'A supporter'}
                          </span>
                          <span className="shrink-0 text-sm font-bold text-terracotta-dark">{inr(donation.amount)}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-faint">
                          {donation.craftType ? `${donation.craftType} · ` : 'All crafts · '}
                          {formatDate(donation.createdAt)}
                        </p>
                        {donation.message && (
                          <p className="mt-2 line-clamp-2 text-sm italic leading-5 text-ink-soft">“{donation.message}”</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <div className="flex gap-3 rounded-xl border border-saffron/30 bg-saffron-soft/55 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-lg text-saffron-dark" aria-hidden="true">
              ✳
            </span>
            <p className="text-sm leading-6 text-ink-soft">
              <strong className="text-ink">Small or large, it all matters.</strong> Choose an amount that feels comfortable for you.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Donate;
