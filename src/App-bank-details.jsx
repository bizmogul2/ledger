import React, { useState, useEffect } from "react";
import { Mail, Lock, LogOut, Plus, CheckCircle2, Clock, Users, UserCircle } from "lucide-react";
import { supabase } from "./supabaseClient";

const C = {
  ink: "#16241F",
  paper: "#F7F5F0",
  card: "#FFFFFF",
  green: "#2F6B4F",
  gold: "#B8901F",
  red: "#B23A2E",
  muted: "#6B7268",
  line: "#DFE3DC",
};

function fmtN(n) {
  return "₦" + Number(n || 0).toLocaleString("en-NG");
}

function fmtDate(d) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function addMonths(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

function buildSchedule(investmentDate, monthlyPayout, amountInvested) {
  const rows = [];
  for (let i = 1; i <= 6; i++) {
    rows.push({ due_date: addMonths(investmentDate, i), amount: monthlyPayout, type: "return" });
  }
  rows.push({ due_date: addMonths(investmentDate, 6), amount: amountInvested, type: "principal" });
  return rows;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      let { data: existing } = await supabase.from("ledger_profiles").select("*").eq("id", session.user.id).maybeSingle();
      if (!existing) {
        const { data: created } = await supabase
          .from("ledger_profiles")
          .insert({ id: session.user.id, email: session.user.email, full_name: authName || session.user.email })
          .select()
          .maybeSingle();
        existing = created;
      }
      setProfile(existing);
      // If this person is an investor, try to claim any unclaimed investor
      // record an admin already created with their email.
      if (existing?.role === "investor") {
        await supabase.from("investors").update({ user_id: session.user.id }).eq("email", session.user.email).is("user_id", null);
      }
      setLoading(false);
    })();
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    if (authMode === "signup") {
      const { error } = await supabase.auth.signUp({ email: authEmail, password: authPassword });
      if (error) setAuthError(error.message);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
      if (error) setAuthError(error.message);
    }
    setAuthBusy(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", background: C.paper, color: C.ink, minHeight: "100vh" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap');`}</style>

      <header style={{ padding: "1.25rem", borderBottom: `1px solid ${C.line}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "1.3rem" }}>Ledger</div>
        {session && (
          <button onClick={handleLogout} style={ghostBtn}><LogOut size={13} /> Sign out</button>
        )}
      </header>

      {!session && (
        <AuthScreen
          authMode={authMode} setAuthMode={setAuthMode}
          authEmail={authEmail} setAuthEmail={setAuthEmail}
          authPassword={authPassword} setAuthPassword={setAuthPassword}
          authName={authName} setAuthName={setAuthName}
          authError={authError} authBusy={authBusy} handleAuth={handleAuth}
        />
      )}

      {session && loading && <div style={{ padding: "2rem", textAlign: "center", color: C.muted }}>Loading...</div>}

      {session && !loading && profile?.role === "investor" && <InvestorView session={session} />}
      {session && !loading && (profile?.role === "admin" || profile?.role === "partner") && (
        <TeamView session={session} isAdmin={profile.role === "admin"} />
      )}
    </div>
  );
}

function AuthScreen({ authMode, setAuthMode, authEmail, setAuthEmail, authPassword, setAuthPassword, authName, setAuthName, authError, authBusy, handleAuth }) {
  return (
    <div style={{ maxWidth: "24rem", margin: "0 auto", padding: "2.5rem 1.25rem" }}>
      <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
        <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "1.3rem" }}>
          {authMode === "signup" ? "Create your account" : "Sign in"}
        </div>
        <div style={{ color: C.muted, fontSize: "0.85rem", marginTop: "0.3rem" }}>
          For investors, partners, and admin access only.
        </div>
      </div>
      <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
        {authMode === "signup" && (
          <input placeholder="Full name" value={authName} onChange={(e) => setAuthName(e.target.value)} style={inputStyle} />
        )}
        <input type="email" required placeholder="Email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} style={inputStyle} />
        <input type="password" required minLength={6} placeholder="Password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} style={inputStyle} />
        {authError && <div style={{ color: C.red, fontSize: "0.8rem" }}>{authError}</div>}
        <button type="submit" disabled={authBusy} style={primaryBtn}>
          {authBusy ? "One moment..." : authMode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
      <div style={{ textAlign: "center", marginTop: "1rem", fontSize: "0.85rem", color: C.muted }}>
        {authMode === "signup" ? "Already have an account?" : "New here?"}{" "}
        <button onClick={() => setAuthMode(authMode === "signup" ? "login" : "signup")} style={linkBtn}>
          {authMode === "signup" ? "Sign in" : "Create one"}
        </button>
      </div>
      <div style={{ marginTop: "1.5rem", fontSize: "0.75rem", color: C.muted, textAlign: "center", lineHeight: 1.5 }}>
        Investors: use the same email your investment was registered with.
      </div>
    </div>
  );
}

function InvestorView({ session }) {
  const [investor, setInvestor] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: inv } = await supabase.from("investors").select("*").eq("user_id", session.user.id).maybeSingle();
      setInvestor(inv);
      if (inv) {
        const { data: p } = await supabase.from("payouts").select("*").eq("investor_id", inv.id).order("due_date");
        setPayouts(p || []);
      }
      setLoading(false);
    })();
  }, [session]);

  if (loading) return <div style={{ padding: "2rem", textAlign: "center", color: C.muted }}>Loading your investment...</div>;

  if (!investor) {
    return (
      <div style={{ padding: "2rem 1.25rem", textAlign: "center", maxWidth: "24rem", margin: "0 auto" }}>
        <div style={{ color: C.muted, fontSize: "0.9rem", lineHeight: 1.6 }}>
          We don't see an investment linked to this email yet. If you've just invested, check back shortly, or contact the team directly.
        </div>
      </div>
    );
  }

  const paidCount = payouts.filter((p) => p.status === "paid").length;

  return (
    <div style={{ maxWidth: "28rem", margin: "0 auto", padding: "1.5rem 1.25rem 3rem" }}>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: "12px", padding: "1.2rem", marginBottom: "1.5rem" }}>
        <div style={{ color: C.muted, fontSize: "0.78rem" }}>Welcome, {investor.full_name}</div>
        <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "1.6rem", marginTop: "0.3rem" }}>
          {fmtN(investor.amount_invested)}
        </div>
        <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: "2px" }}>Invested on {fmtDate(investor.investment_date)}</div>
        <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.9rem" }}>
          <Pill label="Monthly payout" value={fmtN(investor.monthly_payout)} />
          <Pill label="Progress" value={`${paidCount}/${payouts.length}`} />
        </div>
      </div>

      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "1rem", marginBottom: "0.7rem" }}>Payout schedule</div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {payouts.map((p) => <PayoutRow key={p.id} payout={p} />)}
      </div>
    </div>
  );
}

function TeamView({ session, isAdmin }) {
  const [investors, setInvestors] = useState([]);
  const [partners, setPartners] = useState([]);
  const [payoutsByInvestor, setPayoutsByInvestor] = useState({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", amount_invested: "", monthly_payout: "", investment_date: "", referred_by: "", bank_name: "", account_number: "", account_name: "" });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  async function loadData() {
    setLoading(true);
    const { data: inv } = await supabase.from("investors").select("*").order("investment_date", { ascending: false });
    setInvestors(inv || []);
    const { data: pay } = await supabase.from("payouts").select("*").order("due_date");
    const grouped = {};
    (pay || []).forEach((p) => {
      if (!grouped[p.investor_id]) grouped[p.investor_id] = [];
      grouped[p.investor_id].push(p);
    });
    setPayoutsByInvestor(grouped);
    const { data: team } = await supabase.from("ledger_profiles").select("id, full_name, email").in("role", ["admin", "partner"]);
    setPartners(team || []);
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function addInvestor(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    const { data: newInv, error } = await supabase
      .from("investors")
      .insert({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        amount_invested: Number(form.amount_invested),
        monthly_payout: Number(form.monthly_payout),
        investment_date: form.investment_date,
        referred_by: form.referred_by || null,
        bank_name: form.bank_name,
        account_number: form.account_number,
        account_name: form.account_name,
      })
      .select()
      .maybeSingle();
    if (error) {
      setSaveError(error.message);
      setSaving(false);
      return;
    }
    const schedule = buildSchedule(form.investment_date, Number(form.monthly_payout), Number(form.amount_invested));
    const { error: payoutError } = await supabase.from("payouts").insert(schedule.map((s) => ({ ...s, investor_id: newInv.id })));
    if (payoutError) setSaveError(payoutError.message);
    setSaving(false);
    setShowForm(false);
    setForm({ full_name: "", email: "", phone: "", amount_invested: "", monthly_payout: "", investment_date: "", referred_by: "", bank_name: "", account_number: "", account_name: "" });
    loadData();
  }

  async function markPaid(payoutId) {
    await supabase.from("payouts").update({ status: "paid", paid_date: new Date().toISOString().slice(0, 10) }).eq("id", payoutId);
    loadData();
  }

  if (loading) return <div style={{ padding: "2rem", textAlign: "center", color: C.muted }}>Loading investors...</div>;

  return (
    <div style={{ maxWidth: "36rem", margin: "0 auto", padding: "1.5rem 1.25rem 3rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Users size={18} color={C.green} />
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "1.1rem" }}>
            {investors.length} investor{investors.length !== 1 ? "s" : ""}
          </div>
        </div>
        {isAdmin && (
          <button onClick={() => setShowForm(!showForm)} style={primaryBtnSmall}><Plus size={14} /> Add investor</button>
        )}
      </div>

      {showForm && (
        <form onSubmit={addInvestor} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: "10px", padding: "1rem", marginBottom: "1.2rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input required placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} style={inputStyle} />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
          <input required type="number" placeholder="Amount invested (₦)" value={form.amount_invested} onChange={(e) => setForm({ ...form, amount_invested: e.target.value })} style={inputStyle} />
          <input required type="number" placeholder="Monthly payout (₦)" value={form.monthly_payout} onChange={(e) => setForm({ ...form, monthly_payout: e.target.value })} style={inputStyle} />
          <input required type="date" value={form.investment_date} onChange={(e) => setForm({ ...form, investment_date: e.target.value })} style={inputStyle} />
          <select value={form.referred_by} onChange={(e) => setForm({ ...form, referred_by: e.target.value })} style={inputStyle}>
            <option value="">Referred by (optional)</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name || p.email}</option>
            ))}
          </select>
          <div style={{ fontSize: "0.78rem", color: C.muted, marginTop: "0.2rem" }}>Bank details (for paying them)</div>
          <input placeholder="Bank name" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} style={inputStyle} />
          <input placeholder="Account number" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} style={inputStyle} />
          <input placeholder="Account name" value={form.account_name} onChange={(e) => setForm({ ...form, account_name: e.target.value })} style={inputStyle} />
          {saveError && <div style={{ color: C.red, fontSize: "0.8rem" }}>{saveError}</div>}
          <button type="submit" disabled={saving} style={primaryBtn}>{saving ? "Saving..." : "Save investor & generate schedule"}</button>
        </form>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {investors.map((inv) => {
          const payouts = payoutsByInvestor[inv.id] || [];
          const paidCount = payouts.filter((p) => p.status === "paid").length;
          const isOpen = expanded === inv.id;
          const referrer = partners.find((p) => p.id === inv.referred_by);
          return (
            <div key={inv.id} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: "10px", padding: "0.9rem" }}>
              <button onClick={() => setExpanded(isOpen ? null : inv.id)} style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <UserCircle size={20} color={C.muted} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>{inv.full_name}</div>
                    <div style={{ color: C.muted, fontSize: "0.78rem" }}>{inv.email}</div>
                    {referrer && <div style={{ color: C.green, fontSize: "0.72rem", marginTop: "1px" }}>Referred by {referrer.full_name || referrer.email}</div>}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>{fmtN(inv.amount_invested)}</div>
                  <div style={{ color: C.muted, fontSize: "0.75rem" }}>{paidCount}/{payouts.length} paid</div>
                </div>
              </button>
              {isOpen && (
                <div style={{ marginTop: "0.8rem", paddingTop: "0.8rem", borderTop: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {inv.account_number && (
                    <div style={{ background: C.paper, border: `1px solid ${C.line}`, borderRadius: "8px", padding: "0.7rem 0.8rem", marginBottom: "0.2rem" }}>
                      <div style={{ fontSize: "0.72rem", color: C.muted, marginBottom: "0.3rem" }}>Pay to</div>
                      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: "0.95rem" }}>{inv.account_number}</div>
                      <div style={{ fontSize: "0.82rem", marginTop: "2px" }}>{inv.account_name} · {inv.bank_name}</div>
                    </div>
                  )}
                  {payouts.map((p) => (
                    <PayoutRow key={p.id} payout={p} onMarkPaid={isAdmin ? () => markPaid(p.id) : null} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PayoutRow({ payout, onMarkPaid }) {
  const isPaid = payout.status === "paid";
  const isOverdue = !isPaid && new Date(payout.due_date) < new Date();
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: C.card, border: `1px solid ${C.line}`, borderRadius: "8px", padding: "0.6rem 0.8rem" }}>
      <div>
        <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>
          {payout.type === "principal" ? "Principal repayment" : "Monthly return"}
        </div>
        <div style={{ color: C.muted, fontSize: "0.75rem" }}>Due {fmtDate(payout.due_date)}</div>
      </div>
      <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>{fmtN(payout.amount)}</div>
        {isPaid ? (
          <span style={{ ...statusPill, background: "#E7F3EC", color: C.green }}><CheckCircle2 size={12} /> Paid</span>
        ) : onMarkPaid ? (
          <button onClick={onMarkPaid} style={{ ...statusPill, background: isOverdue ? "#FBEAE8" : "#F1EFE9", color: isOverdue ? C.red : C.muted, cursor: "pointer", border: "none" }}>
            <Clock size={12} /> Mark paid
          </button>
        ) : (
          <span style={{ ...statusPill, background: isOverdue ? "#FBEAE8" : "#F1EFE9", color: isOverdue ? C.red : C.muted }}>
            <Clock size={12} /> {isOverdue ? "Overdue" : "Pending"}
          </span>
        )}
      </div>
    </div>
  );
}

function Pill({ label, value }) {
  return (
    <div style={{ background: C.paper, border: `1px solid ${C.line}`, borderRadius: "8px", padding: "0.5rem 0.7rem", flex: 1 }}>
      <div style={{ fontSize: "0.68rem", color: C.muted }}>{label}</div>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: "0.9rem" }}>{value}</div>
    </div>
  );
}

const inputStyle = { width: "100%", border: `1px solid ${C.line}`, borderRadius: "7px", padding: "0.6rem 0.75rem", fontSize: "0.88rem", fontFamily: "inherit", background: "#fff" };
const primaryBtn = { background: C.ink, color: "#fff", border: "none", borderRadius: "8px", padding: "0.7rem", fontWeight: 600, fontSize: "0.88rem", cursor: "pointer", width: "100%" };
const primaryBtnSmall = { background: C.ink, color: "#fff", border: "none", borderRadius: "7px", padding: "0.5rem 0.8rem", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" };
const ghostBtn = { background: "none", border: `1px solid ${C.line}`, color: C.muted, borderRadius: "6px", padding: "0.4rem 0.7rem", fontSize: "0.78rem", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" };
const linkBtn = { background: "none", border: "none", color: C.green, fontWeight: 600, cursor: "pointer", fontSize: "0.85rem", padding: 0 };
const statusPill = { display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "0.72rem", fontWeight: 600, padding: "3px 7px", borderRadius: "5px" };
