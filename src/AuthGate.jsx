
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    if (!email.trim() || !password) {
      setMessage("ایمیل و رمز عبور رو وارد کن.");
      return;
    }

    if (password.length < 6) {
      setMessage("رمز عبور باید حداقل ۶ کاراکتر باشه.");
      return;
    }

    setBusy(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        if (data.session) {
          setMessage("ثبت‌نام موفق بود! 🌷");
        } else {
          setMessage("ثبت‌نام انجام شد. ایمیلت رو برای تأیید حساب بررسی کن.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;
      }
    } catch (error) {
      setMessage(error.message || "مشکلی پیش اومد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  if (loading) {
    return (
      <div style={styles.center}>
        <p>در حال بررسی حساب کاربری... 🌷</p>
      </div>
    );
  }

  if (session) {
    return (
      <>
        {children}
        <button onClick={handleLogout} style={styles.logout}>
          خروج از حساب
        </button>
      </>
    );
  }

  return (
    <main style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <div style={styles.flower}>🌷</div>
        <h1 style={styles.title}>RomSeries</h1>
        <p style={styles.subtitle}>فضای کاری کوچیک و دوست‌داشتنی ما</p>

        <h2 style={styles.heading}>
          {mode === "login" ? "خوش برگشتی!" : "به تیم ما خوش اومدی!"}
        </h2>

        <label style={styles.label}>ایمیل</label>
        <input
          style={styles.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@email.com"
          autoComplete="email"
          required
        />

        <label style={styles.label}>رمز عبور</label>
        <input
          style={styles.input}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="حداقل ۶ کاراکتر"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
        />

        {message && <p style={styles.message}>{message}</p>}

        <button type="submit" disabled={busy} style={styles.submit}>
          {busy
            ? "لطفاً صبر کن..."
            : mode === "login"
              ? "ورود به حساب"
              : "ساخت حساب کاربری"}
        </button>

        <p style={styles.switchText}>
          {mode === "login" ? "هنوز حساب نداری؟" : "قبلاً ثبت‌نام کردی؟"}
          <button
            type="button"
            style={styles.switchButton}
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setMessage("");
            }}
          >
            {mode === "login" ? "ثبت‌نام" : "ورود"}
          </button>
        </p>
      </form>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    background: "#fcf9f7",
    direction: "rtl",
    fontFamily: "Tahoma, sans-serif",
  },
  center: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    background: "#fcf9f7",
    direction: "rtl",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    padding: 32,
    borderRadius: 24,
    background: "#fff",
    boxShadow: "0 12px 40px rgba(100, 70, 70, 0.09)",
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  flower: { fontSize: 38, textAlign: "center" },
  title: {
    textAlign: "center",
    color: "#bd8295",
    margin: 0,
    fontSize: 30,
  },
  subtitle: {
    textAlign: "center",
    color: "#999",
    fontSize: 13,
    margin: "0 0 12px",
  },
  heading: {
    textAlign: "center",
    color: "#51464a",
    fontSize: 20,
  },
  label: { color: "#66575c", fontSize: 13 },
  input: {
    padding: 13,
    border: "1px solid #eadde1",
    borderRadius: 12,
    outlineColor: "#d7a8b7",
    direction: "ltr",
    textAlign: "left",
    fontSize: 14,
  },
  submit: {
    border: 0,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    background: "#c98fa2",
    color: "white",
    fontSize: 15,
    cursor: "pointer",
  },
  message: {
    color: "#a65f78",
    fontSize: 13,
    lineHeight: 1.8,
    textAlign: "center",
  },
  switchText: {
    textAlign: "center",
    color: "#777",
    fontSize: 13,
  },
  switchButton: {
    border: 0,
    background: "transparent",
    color: "#b8758d",
    cursor: "pointer",
    marginRight: 6,
    fontWeight: "bold",
  },
  logout: {
    position: "fixed",
    top: 12,
    left: 12,
    zIndex: 1000,
    padding: "9px 14px",
    border: "1px solid #eadde1",
    borderRadius: 10,
    background: "#fff",
    color: "#a65f78",
    cursor: "pointer",
  },
};
