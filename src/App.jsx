import { useState, useEffect, useMemo, useRef } from 'react';

// ─── 共享雲端儲存 ────────────────────────────────────────────────────────────
const store = {
  async get(k) {
    try {
      if (window.storage?.get) {
        const r = await window.storage.get(k, true);
        return r ? JSON.parse(r.value) : null;
      }
      const raw = window.localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  async set(k, v) {
    try {
      if (window.storage?.set) {
        await window.storage.set(k, JSON.stringify(v), true);
      } else {
        window.localStorage.setItem(k, JSON.stringify(v));
      }
    } catch {}
  }
};

// ─── 常數 ─────────────────────────────────────────────────────────────────────
const STATUS_FLOW = ['量身', '已打單', '叫料', '車縫', '待試穿', '修改', '待取件', '交件'];
const STATUS_COLOR = { '量身': '#C4A882', '已打單': '#B89A70', '叫料': '#A08B6E', '車縫': '#8B7355', '待試穿': '#7A6248', '修改': '#E8C96D', '待取件': '#6DBF9E', '交件': '#4A9E7A' };
const ITEM_CATS = ['2件式', '3件式', '單西裝', '單西褲', '單馬甲', '訂製襯衫', '皮鞋', '其他'];
const EXP_CATS = ['租金', '水電', '薪資', '訂做進貨', '成品進貨', '皮鞋進貨', '運費稅金', '修改費', '電信', '廣告費', '其他'];
const EXP_COLORS = ['#C4A882', '#A08B6E', '#8B7355', '#7A6248', '#6B5340', '#5C4433', '#E8C96D', '#6DBF9E', '#4A9E7A', '#B89A70', '#9A8060'];
const CARD_FEE = 0.02;

const INIT_ORDERS = [
  { id: 'S001', client: '陳先生', phone: '0912-345-678', item: '2件式', fabric: 'Super 120s 深藍', price: 28000, deposit: 14000, depositType: '現金', depositDate: '2026-05-01', payments: [], status: '待試穿', date: '2026-05-01', fittingDate: '2026-06-05', useDate: '2026-06-20', shipDate: '', arrivalDate: '', note: '肩寬微調', history: [] },
  { id: 'S002', client: '林小姐', phone: '0923-456-789', item: '3件式', fabric: '羊毛混紡 墨綠', price: 22000, deposit: 11000, depositType: '現金', depositDate: '2026-05-10', payments: [], status: '車縫', date: '2026-05-10', fittingDate: '2026-06-08', useDate: '2026-06-15', shipDate: '2026-06-10', arrivalDate: '2026-06-12', note: '外縣市寄送', history: [] },
  { id: 'S003', client: '王董事長', phone: '0934-567-890', item: '單西裝', fabric: 'Super 150s 炭灰', price: 45000, deposit: 22500, depositType: '刷卡', depositDate: '2026-04-15', payments: [{ amount: 22500, date: '2026-05-20', type: '現金', note: '尾款' }], status: '交件', date: '2026-04-15', fittingDate: '2026-05-10', useDate: '2026-05-25', shipDate: '', arrivalDate: '', note: 'VIP客戶', history: [] }
];
const INIT_EXPENSES = [
  { id: 'E001', date: '2026-05-05', category: '訂做進貨', amount: 8500, note: 'Super 150s 炭灰 3米' },
  { id: 'E002', date: '2026-05-10', category: '成品進貨', amount: 1200, note: '金屬鈕扣、拉鍊' },
  { id: 'E003', date: '2026-05-15', category: '薪資', amount: 35000, note: '5月薪資' },
  { id: 'E004', date: '2026-04-05', category: '租金', amount: 25000, note: '4月店租' },
  { id: 'E005', date: '2026-04-12', category: '訂做進貨', amount: 12000, note: '羊毛混紡布料' }
];

// ─── 工具函式 ─────────────────────────────────────────────────────────────────
const fmt = n => 'NT$ ' + Math.abs(Math.round(n)).toLocaleString();
const today = () => new Date().toISOString().slice(0, 10);
const totalPaid = o => (o.deposit || 0) + (o.payments || []).reduce((s, p) => s + (p.amount || 0), 0);
const totalDue = o => (o.price || 0) - totalPaid(o);
const newId = prefix => prefix + String(Date.now()).slice(-6);

function hashPwd(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return String(h);
}
const UNLOCK_KEY = '__suit_unlock_until';

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@300;400;600;700&family=Cinzel:wght@400;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
html,body,#root{height:100%;}
body{background:#0C0804;font-family:'Noto Serif TC',Georgia,serif;}
::-webkit-scrollbar{width:4px;height:4px;}
::-webkit-scrollbar-track{background:#140E08;}
::-webkit-scrollbar-thumb{background:#3D2A18;border-radius:2px;}
::-webkit-scrollbar-thumb:hover{background:#5C4030;}
input,textarea,select,button{font-family:'Noto Serif TC',serif;}
.tab-btn{background:none;border:none;padding:12px 20px;font-size:12px;letter-spacing:2.5px;color:#5C4433;transition:all .3s;position:relative;white-space:nowrap;cursor:pointer;font-family:'Noto Serif TC',serif;}
.tab-btn.active{color:#D4B896;}
.tab-btn.active::after{content:'';position:absolute;bottom:-1px;left:20%;right:20%;height:1px;background:linear-gradient(90deg,transparent,#C4A882,transparent);}
.tab-btn:hover{color:#A08B6E;}
.card{background:#161009;border:1px solid #2A1E12;border-radius:4px;transition:border-color .2s,box-shadow .2s;}
.card:hover{border-color:#3D2A18;box-shadow:0 4px 24px rgba(0,0,0,.3);}
.btn-gold{background:linear-gradient(135deg,#C4A882 0%,#9A7850 50%,#C4A882 100%);background-size:200%;border:none;color:#0C0804;padding:8px 18px;border-radius:2px;font-size:11px;letter-spacing:2px;font-weight:700;transition:all .3s;white-space:nowrap;cursor:pointer;font-family:'Noto Serif TC',serif;}
.btn-gold:hover{background-position:right;box-shadow:0 2px 12px rgba(196,168,130,.3);}
.btn-outline{background:none;border:1px solid #3D1E12;color:#7A6248;padding:7px 14px;border-radius:2px;font-size:11px;letter-spacing:1.5px;transition:all .2s;white-space:nowrap;cursor:pointer;font-family:'Noto Serif TC',serif;}
.btn-outline:hover{border-color:#C4A882;color:#C4A882;}
.btn-danger{background:none;border:1px solid #4D2020;color:#8B4040;padding:7px 14px;border-radius:2px;font-size:11px;letter-spacing:1.5px;transition:all .2s;cursor:pointer;font-family:'Noto Serif TC',serif;}
.btn-danger:hover{border-color:#E87070;color:#E87070;}
.inp{background:#100B06;border:1px solid #2A1E12;color:#E0D4C0;border-radius:2px;padding:8px 11px;font-size:12px;outline:none;width:100%;transition:border .2s;font-family:'Noto Serif TC',serif;}
.inp:focus{border-color:#8B7355;background:#140E08;}
.inp:hover:not(:focus){border-color:#3D2A18;}
select.inp{cursor:pointer;}
.badge{display:inline-block;padding:2px 9px;border-radius:1px;font-size:9px;letter-spacing:2px;font-weight:600;}
.overlay{position:fixed;inset:0;background:rgba(5,3,1,.94);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);}
.modal{background:#100B06;border:1px solid #3D1E12;border-radius:4px;padding:28px;width:100%;max-width:580px;max-height:92vh;overflow-y:auto;box-shadow:0 24px 64px rgba(0,0,0,.6);}
.section-title{font-size:9px;letter-spacing:4px;color:#4D3420;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid #1E1409;text-transform:uppercase;}
.kpi-card{background:#0E0904;border:1px solid #2A1E12;border-radius:4px;padding:18px 20px;position:relative;overflow:hidden;}
.kpi-card::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:var(--accent,#C4A882);opacity:.5;}
.flex{display:flex;align-items:center;flex-wrap:wrap;}
.err-box{background:#200808;border:1px solid #4D1A1A;border-radius:2px;padding:8px 12px;font-size:11px;color:#E87070;letter-spacing:1px;margin-bottom:10px;}
.row-flex{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.ornament{color:#3D2A18;font-size:10px;letter-spacing:8px;}
@keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
.fade-in{animation:fadeIn .4s ease forwards;}
@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
.sync-dot{width:6px;height:6px;border-radius:50%;background:#4A9E7A;display:inline-block;margin-right:6px;animation:pulse 2s ease infinite;}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.8)}}
.progress-bar{display:flex;gap:2px;margin:10px 0;}
.progress-seg{flex:1;height:3px;border-radius:1px;transition:background .4s;}
.chip{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:1px;font-size:9px;letter-spacing:1.5px;border:1px solid;cursor:pointer;transition:all .2s;white-space:nowrap;}
`;

// ─── Lock Screen ──────────────────────────────────────────────────────────────
function LockScreen({ mode, onUnlock, onSetup }) {
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);

  const submit = () => {
    if (mode === 'setup') {
      if (pwd.length < 4) { setErr('密碼至少 4 個字元'); return; }
      if (pwd !== pwd2) { setErr('兩次密碼輸入不一致'); return; }
      setErr(''); onSetup(pwd);
    } else {
      if (!pwd) { setErr('請輸入密碼'); return; }
      const ok = onUnlock(pwd);
      if (!ok) { setErr('密碼錯誤，請重新輸入'); setPwd(''); setShake(true); setTimeout(() => setShake(false), 600); }
    }
  };

  return (
    <div style={{ fontFamily: "'Noto Serif TC',Georgia,serif", background: '#0C0804', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative', overflow: 'hidden' }}>
      <style>{CSS}</style>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(ellipse 60% 40% at 50% 50%, rgba(196,168,130,.04) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: '10%', left: '50%', transform: 'translateX(-50%)', width: 1, height: '80%', background: 'linear-gradient(180deg,transparent,rgba(196,168,130,.06),transparent)', pointerEvents: 'none' }} />
      <div style={{ width: '100%', maxWidth: 360, textAlign: 'center', position: 'relative', zIndex: 1 }} className="fade-in">
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontFamily: "'Cinzel',serif", fontSize: 11, letterSpacing: 8, color: '#4D3420', marginBottom: 16, textTransform: 'uppercase' }}>Bespoke Suit Atelier</div>
          <div style={{ width: 60, height: 1, background: 'linear-gradient(90deg,transparent,#6B5340,transparent)', margin: '0 auto 20px' }} />
          <div style={{ fontSize: 32, marginBottom: 8 }}>{mode === 'setup' ? '🔐' : '🔒'}</div>
          <div style={{ fontFamily: "'Cinzel',serif", fontSize: 16, letterSpacing: 4, color: '#C4A882', fontWeight: 600 }}>
            {mode === 'setup' ? '初次設定' : '請輸入密碼'}
          </div>
        </div>
        <div className="card" style={{ padding: '28px 24px', textAlign: 'left', animation: shake ? 'shake .5s ease' : 'none' }}>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 9, color: '#5C4433', letterSpacing: 2, marginBottom: 6, textTransform: 'uppercase' }}>{mode === 'setup' ? '設定密碼' : '密碼'}</div>
            <input className="inp" type="password" value={pwd} autoFocus
              onChange={e => setPwd(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && mode !== 'setup') submit(); }}
              placeholder="請輸入密碼" />
          </div>
          {mode === 'setup' && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 9, color: '#5C4433', letterSpacing: 2, marginBottom: 6, textTransform: 'uppercase' }}>確認密碼</div>
              <input className="inp" type="password" value={pwd2}
                onChange={e => setPwd2(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submit(); }}
                placeholder="再次輸入密碼" />
            </div>
          )}
          {err && <div className="err-box" style={{ marginBottom: 14 }}>{err}</div>}
          <button className="btn-gold" style={{ width: '100%', padding: '11px', fontSize: 12, letterSpacing: 2 }} onClick={submit}>
            {mode === 'setup' ? '設定並進入' : '解 鎖'}
          </button>
          {mode === 'setup' && (
            <div style={{ fontSize: 10, color: '#3D2A18', marginTop: 14, lineHeight: 1.8, textAlign: 'center' }}>
              此密碼為店內共用帳本使用<br />請妥善保管，遺失需重設
            </div>
          )}
        </div>
        <div style={{ fontSize: 9, color: '#2A1E12', marginTop: 20, letterSpacing: 2 }}>
          同一裝置 12 小時內免再輸入
        </div>
      </div>
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}`}</style>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState(null);
  const [exps, setExps] = useState(null);
  const [bank, setBank] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const isFirstLoad = useRef(true);
  const [pwdHash, setPwdHash] = useState(undefined);
  const [unlocked, setUnlocked] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    (async () => {
      const h = await store.get('sv3_pwd');
      setPwdHash(h ?? null);
      try { const until = window[UNLOCK_KEY]; if (until && Date.now() < until) setUnlocked(true); } catch {}
      setAuthReady(true);
    })();
  }, []);

  const handleSetup = (pwd) => {
    const h = hashPwd(pwd);
    store.set('sv3_pwd', h);
    setPwdHash(h);
    window[UNLOCK_KEY] = Date.now() + 12 * 3600 * 1000;
    setUnlocked(true);
  };

  const handleUnlock = (pwd) => {
    if (hashPwd(pwd) === pwdHash) {
      window[UNLOCK_KEY] = Date.now() + 12 * 3600 * 1000;
      setUnlocked(true);
      return true;
    }
    return false;
  };

  const loadAll = async () => {
    const o = await store.get('sv3_orders');
    const e = await store.get('sv3_exps');
    const b = await store.get('sv3_bank');
    setOrders(o ?? INIT_ORDERS);
    setExps(e ?? INIT_EXPENSES);
    setBank(b ?? []);
    setLastSync(new Date());
  };

  useEffect(() => { if (!unlocked) return; loadAll().then(() => setLoaded(true)); }, [unlocked]);

  useEffect(() => {
    if (!loaded || orders === null) return;
    if (isFirstLoad.current) { isFirstLoad.current = false; return; }
    store.set('sv3_orders', orders).then(() => setLastSync(new Date()));
  }, [orders, loaded]);

  useEffect(() => { if (!loaded || exps === null) return; store.set('sv3_exps', exps).then(() => setLastSync(new Date())); }, [exps, loaded]);
  useEffect(() => { if (!loaded || bank === null) return; store.set('sv3_bank', bank).then(() => setLastSync(new Date())); }, [bank, loaded]);

  useEffect(() => {
    if (!loaded) return;
    const t = setInterval(loadAll, 30000);
    return () => clearInterval(t);
  }, [loaded]);

  useEffect(() => {
    if (window.XLSX) return;
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    document.head.appendChild(s);
  }, []);

  const manualSync = async () => { setSyncing(true); await loadAll(); setSyncing(false); };

  const LoadingScreen = () => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0C0804', flexDirection: 'column', gap: 16 }}>
      <style>{CSS}</style>
      <div style={{ fontFamily: "'Cinzel',serif", fontSize: 10, letterSpacing: 8, color: '#3D2A18' }}>LOADING</div>
      <div style={{ width: 60, height: 1, background: 'linear-gradient(90deg,transparent,#6B5340,transparent)' }} />
    </div>
  );

  if (!authReady) return <LoadingScreen />;
  if (!unlocked) return <LockScreen mode={pwdHash === null ? 'setup' : 'unlock'} onSetup={handleSetup} onUnlock={handleUnlock} />;
  if (!loaded) return <LoadingScreen />;

  const TABS = [{ k: 'orders', l: '跟單管理' }, { k: 'finance', l: '收支帳務' }, { k: 'stats', l: '統計報表' }];

  return (
    <div style={{ fontFamily: "'Noto Serif TC',Georgia,serif", background: '#0C0804', minHeight: '100vh', color: '#E0D4C0' }}>
      <style>{CSS}</style>
      <div style={{ background: '#080502', borderBottom: '1px solid #1E1409', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ padding: '14px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div>
                <div style={{ fontFamily: "'Cinzel',serif", fontSize: 14, letterSpacing: 5, color: '#C4A882', fontWeight: 600 }}>ATELIER</div>
                <div style={{ fontSize: 9, letterSpacing: 6, color: '#3D2A18', marginTop: 1 }}>訂製西裝管理系統</div>
              </div>
              <div style={{ width: 1, height: 28, background: '#1E1409' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="sync-dot" />
                <span style={{ fontSize: 9, color: '#3D2A18', letterSpacing: 1 }}>雲端共享</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 9, color: '#2A1E12', letterSpacing: 1 }}>
              {syncing ? '同步中…' : lastSync ? `${lastSync.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})} 已同步` : ''}
            </span>
            <button className="btn-outline" onClick={manualSync} disabled={syncing} style={{ fontSize: 10, padding: '5px 12px', borderRadius: 20 }}>
              {syncing ? '⟳ 更新中' : '⟳ 同步'}
            </button>
            <button className="btn-outline" onClick={() => { try { window[UNLOCK_KEY] = 0; } catch {} setUnlocked(false); }}
              style={{ borderRadius: 20, fontSize: 10, padding: '5px 12px' }}>
              🔒 鎖定
            </button>
            <div style={{ width: 1, height: 20, background: '#1E1409' }} />
            <nav style={{ display: 'flex' }}>
              {TABS.map(t => (
                <button key={t.k} className={`tab-btn${tab === t.k ? ' active' : ''}`} onClick={() => setTab(t.k)}>{t.l}</button>
              ))}
            </nav>
          </div>
        </div>
      </div>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 24px' }}>
        {tab === 'orders' && <OrdersTab orders={orders} setOrders={setOrders} setExps={setExps} />}
        {tab === 'finance' && <FinanceTab orders={orders} setOrders={setOrders} exps={exps} setExps={setExps} bank={bank} setBank={setBank} />}
        {tab === 'stats' && <StatsTab orders={orders} exps={exps} bank={bank} />}
      </div>
    </div>
  );
}

// ══════════════════════════ SHARED HELPERS ════════════════════════════════════
function Lbl({ children, span2 }) {
  return (
    <div style={span2 ? { gridColumn: '1/-1' } : {}}>
      <div style={{ fontSize: 9, color: '#5C4433', letterSpacing: 1.5, marginBottom: 5, textTransform: 'uppercase' }}>{children[0]}</div>
      {children[1]}
    </div>
  );
}

function ErrMsg({ msg }) {
  if (!msg) return null;
  return <div className="err-box">{msg}</div>;
}

function DateChip({ label, date, color, warn }) {
  if (!date) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const d = new Date(date + 'T00:00:00');
  const diff = Math.round((d - now) / 86400000);
  const urg = diff === 0 || (warn && diff >= 0 && diff <= warn) || diff < 0;
  const txt = diff < 0 ? `已逾${Math.abs(diff)}天` : diff === 0 ? '今日' : `還有${diff}天`;
  return (
    <div style={{ flex: 1, background: urg ? '#1A0808' : '#0A0604', border: `1px solid ${urg ? '#4D2020' : '#1E1409'}`, borderRadius: 3, padding: '6px 10px' }}>
      <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 1, marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 12, color: urg ? '#E87070' : color, fontWeight: 600 }}>{date.slice(5).replace('-', '/')}</div>
      <div style={{ fontSize: 9, color: urg ? '#C05050' : '#3D2A18', marginTop: 1 }}>{txt}</div>
    </div>
  );
}

function PayTypeRow({ value, onChange }) {
  const opts = [
    { v: '現金', icon: '💵', c: '#6DBF9E', bg: '#0A1A12', bd: '#1E4030' },
    { v: '轉帳', icon: '🏦', c: '#6AABDF', bg: '#0A1220', bd: '#1E3050' },
    { v: '刷卡', icon: '💳', c: '#A882E8', bg: '#120A20', bd: '#301E50' }
  ];
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {opts.map(o => {
        const active = value === o.v;
        return (
          <button key={o.v} onClick={() => onChange(o.v)}
            style={{ flex: 1, padding: '7px 4px', borderRadius: 2, border: `1px solid ${active ? o.bd : '#2A1E12'}`,
              background: active ? o.bg : '#100B06', color: active ? o.c : '#4D3420',
              cursor: 'pointer', fontSize: 11, transition: 'all .2s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <span>{o.icon}</span><span>{o.v}</span>
          </button>
        );
      })}
    </div>
  );
}

// ══════════════════════════ ORDERS TAB ═══════════════════════════════════════
function OrdersTab({ orders, setOrders, setExps }) {
  const [search, setSearch] = useState('');
  const [fs, setFs] = useState('全部');
  const [showForm, setShowForm] = useState(false);
  const [editO, setEditO] = useState(null);
  const [viewO, setViewO] = useState(null);

  const filtered = orders.filter(o => {
    const q = search.toLowerCase();
    const mq = !q || o.client.includes(q) || o.id.toLowerCase().includes(q) || o.item.includes(q) || (o.phone || '').includes(q);
    return mq && (fs === '全部' || o.status === fs);
  });

  const saveOrder = (data) => {
    const fees = [];
    const chk = (amt, type, date, lbl) => {
      if (type === '刷卡' && amt > 0) {
        const fee = Math.round(amt * CARD_FEE);
        if (fee > 0) fees.push({ id: newId('F'), date, category: '修改費', amount: fee, note: `刷卡手續費 2% (${lbl} ${amt.toLocaleString()})` });
      }
    };
    chk(+(data.deposit) || 0, data.depositType || '現金', data.depositDate || data.date, '訂金');
    (data.payments || []).forEach((p, i) => chk(+(p.amount) || 0, p.type || '現金', p.date || data.date, `收款${i + 1}`));
    if (fees.length) setExps(prev => [...prev, ...fees]);

    if (editO) {
      setOrders(prev => prev.map(o => o.id === editO.id ? { ...o, ...data } : o));
    } else {
      setOrders(prev => [...prev, { id: newId('S'), ...data, history: [], payments: data.payments || [] }]);
    }
    setShowForm(false); setEditO(null);
  };

  const updStatus = (id, status) => {
    const ts = new Date().toLocaleString('zh-TW');
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status, history: [...(o.history || []), { from: o.status, to: status, time: ts }] } : o));
  };

  const delOrder = (id) => { setOrders(prev => prev.filter(o => o.id !== id)); setViewO(null); };

  const statusCounts = STATUS_FLOW.reduce((a, s) => ({ ...a, [s]: orders.filter(o => o.status === s).length }), {});

  return (
    <div className="fade-in">
      <div className="row-flex" style={{ marginBottom: 18, gap: 8 }}>
        <input className="inp" placeholder="搜尋客戶、編號、品項、電話…" value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 220 }} />
        <select className="inp" value={fs} onChange={e => setFs(e.target.value)} style={{ maxWidth: 120 }}>
          <option>全部</option>
          {STATUS_FLOW.map(s => <option key={s}>{s}</option>)}
        </select>
        <div style={{ marginLeft: 'auto' }}>
          <button className="btn-gold" onClick={() => { setEditO(null); setShowForm(true); }}>＋ 新增訂單</button>
        </div>
      </div>
      <div className="row-flex" style={{ marginBottom: 20, gap: 5 }}>
        {STATUS_FLOW.map(s => {
          const c = STATUS_COLOR[s];
          const active = fs === s;
          return (
            <div key={s} onClick={() => setFs(fs === s ? '全部' : s)}
              className="chip"
              style={{ color: active ? c : '#4D3420', borderColor: active ? c + '55' : '#1E1409', background: active ? c + '18' : 'transparent' }}>
              <span style={{ fontSize: 9, letterSpacing: 1.5 }}>{s}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: c }}>{statusCounts[s]}</span>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 14 }}>
        {filtered.map(o => (
          <OrderCard key={o.id} order={o}
            onEdit={() => { setEditO(o); setShowForm(true); }}
            onView={() => setViewO(o)}
            onStatus={updStatus}
            onDelete={delOrder} />
        ))}
        {!filtered.length && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 60, color: '#2A1E12', letterSpacing: 4, fontSize: 12 }}>
            <div style={{ marginBottom: 8 }}>✦</div>
            尚無符合條件的訂單
          </div>
        )}
      </div>
      {showForm && <OrderForm order={editO} onClose={() => { setShowForm(false); setEditO(null); }} onSave={saveOrder} />}
      {viewO && (
        <OrderDetail
          order={orders.find(o => o.id === viewO.id) || viewO}
          onClose={() => setViewO(null)}
          onStatus={updStatus}
          onDelete={delOrder} />
      )}
    </div>
  );
}

function OrderCard({ order, onEdit, onView, onStatus, onDelete }) {
  const [confirmDel, setConfirmDel] = useState(false);
  const idx = STATUS_FLOW.indexOf(order.status);
  const c = STATUS_COLOR[order.status] || '#C4A882';
  const bal = totalDue(order);
  const rcv = totalPaid(order);

  return (
    <div className="card fade-in" style={{ padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 9, color: '#3D2A18', letterSpacing: 2, marginBottom: 4 }}>{order.id} · {order.date}</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#E0D4C0', letterSpacing: 1, marginBottom: 2 }}>{order.client}</div>
          <div style={{ fontSize: 11, color: '#6B5340' }}>{order.item}
            {order.fabric && <span style={{ color: '#2A1E12' }}> · {order.fabric}</span>}
          </div>
        </div>
        <span className="badge" style={{ background: c + '18', color: c, border: `1px solid ${c}33`, flexShrink: 0, marginLeft: 8 }}>{order.status}</span>
      </div>
      <div className="progress-bar">
        {STATUS_FLOW.map((s, i) => (
          <div key={s} className="progress-seg" title={s}
            style={{ background: i <= idx ? STATUS_COLOR[s] : '#1A1008' }} />
        ))}
      </div>
      {(order.fittingDate || order.useDate || order.shipDate || order.arrivalDate) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10, marginTop: 10 }}>
          {(order.fittingDate || order.useDate) && (
            <div style={{ display: 'flex', gap: 5 }}>
              <DateChip label="試穿" date={order.fittingDate} color="#6AABDF" warn={3} />
              <DateChip label="使用" date={order.useDate} color="#E8C96D" warn={7} />
            </div>
          )}
          {(order.shipDate || order.arrivalDate) && (
            <div style={{ display: 'flex', gap: 5 }}>
              <DateChip label="寄件" date={order.shipDate} color="#A882E8" />
              <DateChip label="到貨" date={order.arrivalDate} color="#6DBF9E" warn={3} />
            </div>
          )}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 12, background: '#080502', borderRadius: 3, padding: '10px 12px', marginTop: 10 }}>
        {[['總價', '#C4A882', order.price], ['已收', '#6DBF9E', rcv], ['尾款', bal === 0 ? '#6DBF9E' : '#E8C96D', bal]].map(([l, cl, v]) => (
          <div key={l} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 1, marginBottom: 3 }}>{l}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: cl }}>{fmt(v)}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
        {idx > 0 && <button className="btn-outline" style={{ flex: 1, fontSize: 10, padding: '5px 6px' }} onClick={() => onStatus(order.id, STATUS_FLOW[idx - 1])}>◀ {STATUS_FLOW[idx - 1]}</button>}
        {idx < STATUS_FLOW.length - 1 && <button className="btn-gold" style={{ flex: 1, fontSize: 10, padding: '5px 6px' }} onClick={() => onStatus(order.id, STATUS_FLOW[idx + 1])}>→ {STATUS_FLOW[idx + 1]}</button>}
      </div>
      <div style={{ display: 'flex', gap: 5 }}>
        <button className="btn-outline" style={{ flex: 1, fontSize: 10, padding: '5px 6px' }} onClick={onView}>詳情</button>
        <button className="btn-outline" style={{ flex: 1, fontSize: 10, padding: '5px 6px' }} onClick={onEdit}>編輯</button>
        {!confirmDel
          ? <button className="btn-danger" style={{ fontSize: 10, padding: '5px 10px' }} onClick={() => setConfirmDel(true)}>刪</button>
          : <>
              <button onClick={() => onDelete(order.id)} style={{ fontSize: 9, padding: '5px 8px', background: '#8B2020', border: 'none', color: '#FFD0D0', borderRadius: 2, cursor: 'pointer', fontWeight: 700 }}>確定</button>
              <button className="btn-outline" style={{ fontSize: 10, padding: '5px 8px' }} onClick={() => setConfirmDel(false)}>取消</button>
            </>
        }
      </div>
    </div>
  );
}

function OrderForm({ order, onClose, onSave }) {
  const td = today();
  const [f, setF] = useState(order ? {
    client: order.client || '', phone: order.phone || '', item: order.item || '', fabric: order.fabric || '',
    price: order.price || '', status: order.status || '量身', date: order.date || td, note: order.note || '',
    fittingDate: order.fittingDate || '', useDate: order.useDate || '',
    shipDate: order.shipDate || '', arrivalDate: order.arrivalDate || '',
    deposit: order.deposit || '', depositType: order.depositType || '現金',
    depositDate: order.depositDate || order.date || td, depositNote: '訂金'
  } : {
    client: '', phone: '', item: '', fabric: '', price: '', status: '量身', date: td, note: '',
    fittingDate: '', useDate: '', shipDate: '', arrivalDate: '',
    deposit: '', depositType: '現金', depositDate: td, depositNote: '訂金'
  });
  const [payments, setPayments] = useState(order ? (order.payments || []).map(p => ({ ...p, payDate: p.date || td, payType: p.type || '現金' })) : []);
  const [err, setErr] = useState('');
  const up = (k, v) => setF(p => ({ ...p, [k]: v }));

  const price = +(f.price) || 0;
  const deposit = +(f.deposit) || 0;
  const extra = payments.reduce((s, p) => s + (+(p.amount) || 0), 0);
  const totalRcv = deposit + extra;
  const balance = price - totalRcv;

  const handleSave = () => {
    if (!f.client) { setErr('請填寫客戶姓名'); return; }
    if (!f.item) { setErr('請選擇訂購品項'); return; }
    if (!f.price) { setErr('請填寫總價'); return; }
    if (balance < 0) { setErr('收款金額超過總價，請確認'); return; }
    setErr('');
    const cleanPayments = payments.filter(p => +(p.amount) > 0).map(p => ({ ...p, amount: +(p.amount), date: p.payDate, type: p.payType }));
    onSave({ ...f, price: +f.price, deposit: +(f.deposit || 0), payments: cleanPayments });
  };

  return (
    <div className="overlay">
      <div className="modal">
        <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, letterSpacing: 4, color: '#C4A882', marginBottom: 24, fontWeight: 600, borderBottom: '1px solid #1E1409', paddingBottom: 16 }}>
          {order ? '編輯訂單' : '新增訂單'}
        </div>
        <div className="section-title">基本資料</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
          <Lbl>{['客戶姓名 *', <input className="inp" value={f.client} onChange={e => up('client', e.target.value)} placeholder="姓名" />]}</Lbl>
          <Lbl>{['聯絡電話', <input className="inp" value={f.phone} onChange={e => up('phone', e.target.value)} placeholder="09xx-xxx-xxx" />]}</Lbl>
          <Lbl span2>{['訂購品項 *',
            <select className="inp" value={f.item} onChange={e => up('item', e.target.value)}>
              <option value="">請選擇…</option>
              {ITEM_CATS.map(c => <option key={c}>{c}</option>)}
            </select>
          ]}</Lbl>
          <Lbl span2>{['布料說明', <input className="inp" value={f.fabric} onChange={e => up('fabric', e.target.value)} placeholder="如：Super 120s 深藍" />]}</Lbl>
          <Lbl>{['接單日期', <input className="inp" type="date" value={f.date} onChange={e => up('date', e.target.value)} />]}</Lbl>
          <Lbl>{['目前進度',
            <select className="inp" value={f.status} onChange={e => up('status', e.target.value)}>
              {STATUS_FLOW.map(s => <option key={s}>{s}</option>)}
            </select>
          ]}</Lbl>
          <Lbl>{['客戶試穿日', <input className="inp" type="date" value={f.fittingDate} onChange={e => up('fittingDate', e.target.value)} />]}</Lbl>
          <Lbl>{['使用日期', <input className="inp" type="date" value={f.useDate} onChange={e => up('useDate', e.target.value)} />]}</Lbl>
          <Lbl>{['寄件日期', <input className="inp" type="date" value={f.shipDate} onChange={e => up('shipDate', e.target.value)} />]}</Lbl>
          <Lbl>{['預計到貨日', <input className="inp" type="date" value={f.arrivalDate} onChange={e => up('arrivalDate', e.target.value)} />]}</Lbl>
          <Lbl span2>{['備註', <textarea className="inp" rows={2} value={f.note} onChange={e => up('note', e.target.value)} />]}</Lbl>
        </div>
        <div className="section-title">價格與收款</div>
        <div style={{ marginBottom: 14 }}>
          <Lbl span2>{['總價 (NT$) *', <input className="inp" type="number" value={f.price} onChange={e => up('price', e.target.value)} placeholder="0" />]}</Lbl>
        </div>
        <PayBlock label="訂金" amount={f.deposit} payDate={f.depositDate} payType={f.depositType} note={f.depositNote}
          onUpdate={(k, v) => up({ amount: 'deposit', payDate: 'depositDate', payType: 'depositType', note: 'depositNote' }[k], v)}
          onDelete={null} />
        {payments.map((p, i) => (
          <PayBlock key={i} label={`收款 ${i + 1}`}
            amount={p.amount} payDate={p.payDate} payType={p.payType} note={p.note}
            onUpdate={(k, v) => setPayments(prev => prev.map((x, xi) => xi === i ? { ...x, [k]: v } : x))}
            onDelete={() => setPayments(prev => prev.filter((_, xi) => xi !== i))} />
        ))}
        <button className="btn-outline" style={{ width: '100%', marginBottom: 14, padding: '9px', fontSize: 11, letterSpacing: 2, borderStyle: 'dashed' }}
          onClick={() => setPayments(p => [...p, { amount: '', payDate: td, payType: '現金', note: '尾款' }])}>
          ＋ 新增收款紀錄
        </button>
        <div style={{ background: '#080502', borderRadius: 3, padding: '14px 16px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 14 }}>
          {[['總價', price, '#C4A882'], ['已收', totalRcv, '#6DBF9E'], ['待收', balance, balance > 0 ? '#E8C96D' : balance === 0 ? '#6DBF9E' : '#E87070']].map(([l, v, cl]) => (
            <div key={l} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 1, marginBottom: 4 }}>{l}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: cl }}>{fmt(v)}</div>
            </div>
          ))}
        </div>
        <ErrMsg msg={err} />
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn-outline" onClick={onClose}>取消</button>
          <button className="btn-gold" onClick={handleSave}>儲存訂單</button>
        </div>
      </div>
    </div>
  );
}

function PayBlock({ label, amount, payDate, payType, note, onUpdate, onDelete }) {
  const isCard = payType === '刷卡';
  const amt = +(amount) || 0;
  const fee = isCard ? Math.round(amt * CARD_FEE) : 0;
  return (
    <div style={{ background: '#080502', border: '1px solid #1E1409', borderRadius: 3, padding: '12px 14px', marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 9, color: '#5C4433', letterSpacing: 2, textTransform: 'uppercase' }}>{label}</span>
        {onDelete && <button onClick={onDelete} style={{ background: 'none', border: 'none', color: '#5C2E2E', fontSize: 16, cursor: 'pointer', lineHeight: 1 }}>×</button>}
      </div>
      <PayTypeRow value={payType} onChange={v => onUpdate('payType', v)} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 10 }}>
        <Lbl>{['金額 (NT$)', <input className="inp" type="number" value={amount} onChange={e => onUpdate('amount', e.target.value)} placeholder="0" />]}</Lbl>
        <Lbl>{['收款日期', <input className="inp" type="date" value={payDate} onChange={e => onUpdate('payDate', e.target.value)} />]}</Lbl>
        <Lbl>{['說明', <input className="inp" value={note} onChange={e => onUpdate('note', e.target.value)} />]}</Lbl>
      </div>
      {isCard && amt > 0 && (
        <div style={{ marginTop: 10, background: '#0E0804', border: '1px solid #3D2A08', borderRadius: 2, padding: '8px 12px', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 10, color: '#5C4433' }}>刷卡 <b style={{ color: '#C4A882' }}>{fmt(amt)}</b></span>
          <span style={{ fontSize: 10, color: '#5C4433' }}>手續費 2% <b style={{ color: '#E87070' }}>−{fee.toLocaleString()}</b></span>
          <span style={{ fontSize: 10, color: '#5C4433' }}>實際入帳 <b style={{ color: '#6DBF9E' }}>{fmt(amt - fee)}</b></span>
        </div>
      )}
    </div>
  );
}

function OrderDetail({ order, onClose, onStatus, onDelete }) {
  const [confirmDel, setConfirmDel] = useState(false);
  const idx = STATUS_FLOW.indexOf(order.status);
  if (!order) return null;

  return (
    <div className="overlay">
      <div className="modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 9, color: '#3D2A18', letterSpacing: 2 }}>{order.id} · {order.date}</div>
            <div style={{ fontFamily: "'Cinzel',serif", fontSize: 18, color: '#C4A882', fontWeight: 600, letterSpacing: 3, marginTop: 4 }}>{order.client}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {!confirmDel
              ? <button className="btn-danger" onClick={() => setConfirmDel(true)} style={{ fontSize: 10, padding: '5px 12px' }}>刪除訂單</button>
              : <div style={{ display: 'flex', gap: 5, alignItems: 'center', background: '#1A0808', border: '1px solid #4D2020', borderRadius: 2, padding: '6px 10px' }}>
                  <span style={{ fontSize: 10, color: '#E87070' }}>確定刪除？</span>
                  <button onClick={() => onDelete(order.id)} style={{ background: '#8B2020', border: 'none', color: '#FFD0D0', padding: '3px 10px', borderRadius: 2, fontSize: 10, cursor: 'pointer', fontWeight: 700 }}>確定</button>
                  <button onClick={() => setConfirmDel(false)} style={{ background: 'none', border: '1px solid #3D2A18', color: '#6B5340', padding: '3px 8px', borderRadius: 2, fontSize: 10, cursor: 'pointer' }}>取消</button>
                </div>
            }
            <button className="btn-outline" style={{ padding: '5px 10px', fontSize: 11 }} onClick={onClose}>✕</button>
          </div>
        </div>
        <div className="section-title">訂單資訊</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 18 }}>
          {[['品項', order.item], ['布料', order.fabric || '—'], ['電話', order.phone || '—'], ['接單日', order.date],
            ['試穿日', order.fittingDate || '—'], ['使用日', order.useDate || '—'],
            ['寄件日', order.shipDate || '—'], ['到貨日', order.arrivalDate || '—'],
            ['總價', fmt(order.price)], ['已收', fmt(totalPaid(order))],
            ['尾款', fmt(totalDue(order))], ['備註', order.note || '—']].map(([k, v]) => (
            <div key={k} style={{ background: '#080502', padding: '8px 12px', borderRadius: 2 }}>
              <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 1 }}>{k}</div>
              <div style={{ fontSize: 12, color: '#E0D4C0', marginTop: 2 }}>{v}</div>
            </div>
          ))}
        </div>
        <div className="section-title">製作進度</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 18 }}>
          {STATUS_FLOW.map((s, i) => {
            const cl = STATUS_COLOR[s];
            return (
              <button key={s} onClick={() => onStatus(order.id, s)}
                style={{ padding: '5px 11px', borderRadius: 2, border: `1px solid ${i <= idx ? cl + '44' : '#1E1409'}`,
                  background: order.status === s ? cl + '20' : 'transparent', color: i <= idx ? cl : '#3D2A18',
                  fontSize: 11, cursor: 'pointer', transition: 'all .2s', fontWeight: order.status === s ? 700 : 400 }}>
                {s}
              </button>
            );
          })}
        </div>
        <div className="section-title">收款紀錄</div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ background: '#080502', borderRadius: 2, padding: '8px 12px', marginBottom: 5, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: '#4D3420' }}>訂金 ({order.depositType || '現金'})</span>
            <span style={{ fontSize: 11, color: '#6DBF9E' }}>{fmt(order.deposit)} <span style={{ color: '#2A1E12', fontSize: 9 }}>({order.depositDate || order.date})</span></span>
          </div>
          {(order.payments || []).map((p, i) => (
            <div key={i} style={{ background: '#080502', borderRadius: 2, padding: '8px 12px', marginBottom: 5, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: '#4D3420' }}>{p.note || '收款'} ({p.type || '現金'})</span>
              <span style={{ fontSize: 11, color: '#6DBF9E' }}>{fmt(p.amount)} <span style={{ color: '#2A1E12', fontSize: 9 }}>({p.date})</span></span>
            </div>
          ))}
          {totalDue(order) === 0
            ? <div style={{ fontSize: 10, color: '#4A9E7A', letterSpacing: 2, textAlign: 'center', padding: '6px 0' }}>✓ 款項已收清</div>
            : <div style={{ fontSize: 11, color: '#6B5340', padding: '6px 0' }}>尾款待收 <b style={{ color: '#E8C96D' }}>{fmt(totalDue(order))}</b></div>
          }
        </div>
        {(order.history || []).length > 0 && <>
          <div className="section-title">進度紀錄</div>
          <div style={{ maxHeight: 130, overflowY: 'auto' }}>
            {[...order.history].reverse().map((h, i) => (
              <div key={i} style={{ display: 'flex', gap: 12, padding: '5px 0', borderBottom: '1px solid #100B06', fontSize: 10, color: '#4D3420' }}>
                <span style={{ color: '#1E1409', minWidth: 140 }}>{h.time}</span>
                <span style={{ color: STATUS_COLOR[h.from] || '#888' }}>{h.from}</span>
                <span style={{ color: '#1E1409' }}>→</span>
                <span style={{ color: STATUS_COLOR[h.to] || '#888' }}>{h.to}</span>
              </div>
            ))}
          </div>
        </>}
      </div>
    </div>
  );
}

function FinanceTab({ orders, setOrders, exps, setExps, bank, setBank }) {
  const [showExp, setShowExp] = useState(false);
  const [editExp, setEditExp] = useState(null);
  const [showPay, setShowPay] = useState(null);
  const [showBank, setShowBank] = useState(false);
  const [editBank, setEditBank] = useState(null);
  const [mFilter, setMFilter] = useState('全部');
  const [prevBal, setPrevBal] = useState(0);

  const allMonths = useMemo(() => {
    const s = new Set();
    orders.forEach(o => { s.add(o.date.slice(0, 7)); (o.payments || []).forEach(p => s.add(p.date.slice(0, 7))); });
    exps.forEach(e => s.add(e.date.slice(0, 7)));
    bank.forEach(b => s.add(b.date.slice(0, 7)));
    return ['全部', ...Array.from(s).sort().reverse()];
  }, [orders, exps, bank]);

  const inRange = d => mFilter === '全部' || (d || '').startsWith(mFilter);

  const allReceipts = useMemo(() => {
    const arr = [];
    orders.forEach(o => {
      if (inRange(o.date)) arr.push({ client: o.client, item: o.item, amount: o.deposit, date: o.date, type: o.depositType || '現金', note: '訂金', status: o.status });
      (o.payments || []).filter(p => inRange(p.date)).forEach(p => arr.push({ client: o.client, item: o.item, amount: p.amount, date: p.date, type: p.type || '現金', note: p.note, status: o.status }));
    });
    return arr.sort((a, b) => b.date.localeCompare(a.date));
  }, [orders, mFilter]);

  const cashIncome = allReceipts.filter(r => r.type === '現金' || r.type === '轉帳').reduce((s, r) => s + r.amount, 0);
  const cardGross = allReceipts.filter(r => r.type === '刷卡').reduce((s, r) => s + r.amount, 0);
  const cardFee = Math.round(cardGross * CARD_FEE);
  const totalIncome = cashIncome + cardGross;
  const totalOrderValue = orders.filter(o => inRange(o.date)).reduce((s, o) => s + o.price, 0);
  const totalExp = exps.filter(e => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
  const profit = totalIncome - totalExp;
  const bankBalance = prevBal + bank.reduce((s, t) => s + (t.type === '存入' ? t.amount : -t.amount), 0);

  const saveExp = (data) => {
    if (editExp) setExps(p => p.map(e => e.id === editExp.id ? { ...e, ...data } : e));
    else setExps(p => [...p, { id: newId('E'), ...data }]);
    setShowExp(false); setEditExp(null);
  };

  const savePay = (order, pay) => {
    setOrders(p => p.map(o => o.id === order.id ? { ...o, payments: [...(o.payments || []), pay] } : o));
    setShowPay(null);
  };

  const saveBank = (data) => {
    if (editBank) setBank(p => p.map(t => t.id === editBank.id ? { ...t, ...data } : t));
    else setBank(p => [...p, { id: newId('B'), ...data }]);
    setShowBank(false); setEditBank(null);
  };

  const KPIs = [
    { l: '訂單總額', v: totalOrderValue, c: '#C4A882', sub: '本期接單' },
    { l: '現金收款', v: cashIncome, c: '#6DBF9E', sub: '現金 + 轉帳' },
    { l: '刷卡收款', v: cardGross, c: '#6AABDF', sub: `手續費 −${cardFee.toLocaleString()}` },
    { l: '本期支出', v: totalExp, c: '#E87070', sub: '費用合計' },
    { l: '淨利潤', v: profit, c: profit >= 0 ? '#6DBF9E' : '#E87070', sub: '實收 − 支出' }
  ];

  return (
    <div className="fade-in">
      <div className="row-flex" style={{ marginBottom: 20, gap: 5 }}>
        <span style={{ fontSize: 9, color: '#3D2A18', letterSpacing: 2, marginRight: 4 }}>期間</span>
        {allMonths.map(m => (
          <button key={m} onClick={() => setMFilter(m)}
            style={{ background: mFilter === m ? '#C4A882' : 'transparent', border: `1px solid ${mFilter === m ? '#C4A882' : '#1E1409'}`,
              color: mFilter === m ? '#0C0804' : '#5C4433', padding: '4px 12px', borderRadius: 20, fontSize: 10, cursor: 'pointer', letterSpacing: 1, transition: 'all .2s' }}>
            {m === '全部' ? '全部' : m.replace('-', '年') + '月'}
          </button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginBottom: 20 }}>
        {KPIs.map(k => (
          <div key={k.l} className="kpi-card" style={{ '--accent': k.c }}>
            <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 2, marginBottom: 8, textTransform: 'uppercase' }}>{k.l}</div>
            <div style={{ fontSize: 17, fontWeight: 700, color: k.c }}>{fmt(k.v)}</div>
            <div style={{ fontSize: 9, color: '#2A1E12', marginTop: 4 }}>{k.sub}</div>
          </div>
        ))}
      </div>
      {cardGross > 0 && (
        <div style={{ background: '#0A0602', border: '1px solid #2A1A04', borderRadius: 3, padding: '10px 16px', marginBottom: 18, display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 9, color: '#8B7040', letterSpacing: 2, textTransform: 'uppercase' }}>刷卡手續費明細</span>
          {[['刷卡總額', cardGross, '#C4A882'], ['手續費(2%)', cardFee, '#E87070'], ['實際入帳', cardGross - cardFee, '#6DBF9E']].map(([l, v, c]) => (
            <span key={l} style={{ fontSize: 11, color: '#4D3420' }}>{l} <b style={{ color: c }}>{fmt(v)}</b></span>
          ))}
        </div>
      )}
      <div className="card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 9, letterSpacing: 3, color: '#4D3420', textTransform: 'uppercase' }}>銀行帳戶</span>
            <span style={{ fontSize: 18, fontWeight: 700, color: bankBalance >= 0 ? '#6DBF9E' : '#E87070' }}>{bankBalance < 0 && '−'}{fmt(Math.abs(bankBalance))}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#080502', border: '1px solid #1E1409', borderRadius: 3, padding: '5px 10px' }}>
              <span style={{ fontSize: 9, color: '#3D2A18' }}>上月餘額</span>
              <input type="number" value={prevBal} onChange={e => setPrevBal(+(e.target.value) || 0)}
                style={{ background: 'transparent', border: 'none', color: '#C4A882', fontWeight: 700, fontSize: 12, width: 90, outline: 'none', textAlign: 'right', fontFamily: 'inherit' }}
                placeholder="0" />
              <span style={{ fontSize: 9, color: '#2A1E12' }}>NT$</span>
            </div>
          </div>
          <button className="btn-gold" style={{ fontSize: 10, padding: '5px 12px' }} onClick={() => { setEditBank(null); setShowBank(true); }}>＋ 新增紀錄</button>
        </div>
        {bank.length === 0 && <div style={{ textAlign: 'center', color: '#1E1409', padding: '12px 0', fontSize: 11, letterSpacing: 2 }}>尚無銀行紀錄</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 180, overflowY: 'auto' }}>
          {[...bank].sort((a, b) => b.date.localeCompare(a.date)).map(t => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', background: '#080502', borderRadius: 2 }}>
              <div>
                <div className="row-flex" style={{ gap: 6, marginBottom: 2 }}>
                  <span style={{ fontSize: 9, padding: '2px 7px', borderRadius: 1,
                    background: t.type === '存入' ? '#0A1A12' : '#1A0808',
                    color: t.type === '存入' ? '#6DBF9E' : '#E87070',
                    border: `1px solid ${t.type === '存入' ? '#1E4030' : '#3D1010'}` }}>{t.type}</span>
                  <span style={{ fontSize: 12, color: '#E0D4C0' }}>{t.note || '—'}</span>
                </div>
                <div style={{ fontSize: 9, color: '#2A1E12' }}>{t.date}</div>
              </div>
              <div className="row-flex" style={{ gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: t.type === '存入' ? '#6DBF9E' : '#E87070' }}>{t.type === '存入' ? '+' : '−'}{t.amount.toLocaleString()}</span>
                <button className="btn-outline" style={{ fontSize: 9, padding: '2px 7px' }} onClick={() => { setEditBank(t); setShowBank(true); }}>編</button>
                <button className="btn-danger" style={{ fontSize: 9, padding: '2px 7px' }} onClick={() => setBank(p => p.filter(b => b.id !== t.id))}>刪</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #1E1409' }}>
            <span style={{ fontSize: 9, letterSpacing: 3, color: '#4D3420', textTransform: 'uppercase' }}>收款明細</span>
            <button className="btn-gold" style={{ fontSize: 10, padding: '4px 10px' }} onClick={() => setShowPay('pick')}>＋ 登記尾款</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {orders.filter(o => inRange(o.date) || (o.payments || []).some(p => inRange(p.date))).map(o => (
              <div key={o.id} className="card" style={{ padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#E0D4C0', fontWeight: 600 }}>{o.client}</div>
                    <div style={{ fontSize: 10, color: '#5C4433' }}>{o.item} · <span style={{ color: STATUS_COLOR[o.status] }}>{o.status}</span></div>
                  </div>
                  {totalDue(o) > 0
                    ? <button className="btn-outline" style={{ fontSize: 9, padding: '3px 9px' }} onClick={() => setShowPay(o)}>收尾款</button>
                    : <span style={{ fontSize: 9, color: '#4A9E7A', letterSpacing: 1 }}>✓ 結清</span>}
                </div>
                <PayTagLine label="訂金" amount={o.deposit} type={o.depositType || '現金'} date={o.date} />
                {(o.payments || []).map((p, i) => <PayTagLine key={i} label={p.note} amount={p.amount} type={p.type || '現金'} date={p.date} />)}
                {totalDue(o) > 0 && <div style={{ fontSize: 10, color: '#5C4433', marginTop: 3 }}>尾款待收 <b style={{ color: '#E8C96D' }}>{fmt(totalDue(o))}</b></div>}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #1E1409' }}>
            <span style={{ fontSize: 9, letterSpacing: 3, color: '#4D3420', textTransform: 'uppercase' }}>支出明細</span>
            <button className="btn-gold" style={{ fontSize: 10, padding: '4px 10px' }} onClick={() => { setEditExp(null); setShowExp(true); }}>＋ 新增支出</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {[...exps].filter(e => inRange(e.date)).sort((a, b) => b.date.localeCompare(a.date)).map(e => (
              <div key={e.id} className="card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="row-flex" style={{ gap: 5, marginBottom: 4 }}>
                    <span style={{ fontSize: 9, background: '#0E0904', border: '1px solid #2A1E12', borderRadius: 1, padding: '2px 7px', color: '#8B7355', letterSpacing: 1 }}>{e.category}</span>
                    <span style={{ fontSize: 12, color: '#E0D4C0' }}>{e.note}</span>
                  </div>
                  <div style={{ fontSize: 9, color: '#2A1E12' }}>{e.date}</div>
                </div>
                <div className="row-flex" style={{ gap: 5 }}>
                  <span style={{ fontSize: 13, color: '#E87070', fontWeight: 600 }}>−{e.amount.toLocaleString()}</span>
                  <button className="btn-outline" style={{ fontSize: 9, padding: '2px 7px' }} onClick={() => { setEditExp(e); setShowExp(true); }}>編</button>
                  <button className="btn-danger" style={{ fontSize: 9, padding: '2px 7px' }} onClick={() => setExps(p => p.filter(ex => ex.id !== e.id))}>刪</button>
                </div>
              </div>
            ))}
            {!exps.filter(e => inRange(e.date)).length && <div style={{ textAlign: 'center', padding: 30, color: '#1E1409', fontSize: 11, letterSpacing: 2 }}>此期間無支出紀錄</div>}
          </div>
        </div>
      </div>
      {showExp && <ExpModal exp={editExp} onClose={() => { setShowExp(false); setEditExp(null); }} onSave={saveExp} />}
      {showPay && showPay !== 'pick' && <PayModal order={showPay} onClose={() => setShowPay(null)} onSave={p => savePay(showPay, p)} />}
      {showPay === 'pick' && <PickModal orders={orders.filter(o => totalDue(o) > 0)} onClose={() => setShowPay(null)} onPick={o => setShowPay(o)} />}
      {showBank && <BankModal tx={editBank} onClose={() => { setShowBank(false); setEditBank(null); }} onSave={saveBank} />}
    </div>
  );
}

function PayTagLine({ label, amount, type, date }) {
  const isCard = type === '刷卡';
  const fee = isCard ? Math.round(amount * CARD_FEE) : 0;
  const typeColor = type === '刷卡' ? '#A882E8' : type === '轉帳' ? '#6AABDF' : '#6DBF9E';
  const typeBg = type === '刷卡' ? '#0A0814' : type === '轉帳' ? '#080E18' : '#080E0C';
  const typeBd = type === '刷卡' ? '#2A1840' : type === '轉帳' ? '#182440' : '#183020';
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 3, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 9, background: typeBg, border: `1px solid ${typeBd}`, borderRadius: 1, padding: '1px 6px', color: typeColor }}>{type}</span>
      <span style={{ fontSize: 11, color: '#5C4433' }}>{label}</span>
      <span style={{ fontSize: 12, color: '#6DBF9E', fontWeight: 600 }}>{fmt(amount)}</span>
      {isCard && <span style={{ fontSize: 9, color: '#E87070' }}>手續費 −{fee.toLocaleString()}</span>}
      <span style={{ fontSize: 9, color: '#2A1E12' }}>{date}</span>
    </div>
  );
}

function ExpModal({ exp, onClose, onSave }) {
  const [f, setF] = useState(exp || { date: today(), category: '租金', amount: '', note: '' });
  const [err, setErr] = useState('');
  const up = (k, v) => setF(p => ({ ...p, [k]: v }));
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 400 }}>
        <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, letterSpacing: 4, color: '#C4A882', marginBottom: 20, fontWeight: 600 }}>{exp ? '編輯支出' : '新增支出'}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Lbl>{['日期', <input className="inp" type="date" value={f.date} onChange={e => up('date', e.target.value)} />]}</Lbl>
          <Lbl>{['類別', <select className="inp" value={f.category} onChange={e => up('category', e.target.value)}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</select>]}</Lbl>
          <Lbl>{['金額 (NT$)', <input className="inp" type="number" value={f.amount} onChange={e => up('amount', e.target.value)} />]}</Lbl>
          <Lbl>{['說明', <input className="inp" value={f.note} onChange={e => up('note', e.target.value)} />]}</Lbl>
        </div>
        <ErrMsg msg={err} />
        <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn-outline" onClick={onClose}>取消</button>
          <button className="btn-gold" onClick={() => { if (!f.amount) { setErr('請填寫金額'); return; } setErr(''); onSave({ ...f, amount: +f.amount }); }}>儲存</button>
        </div>
      </div>
    </div>
  );
}

function PayModal({ order, onClose, onSave }) {
  const bal = totalDue(order);
  const [f, setF] = useState({ amount: bal, date: today(), note: '尾款', type: '現金' });
  const [err, setErr] = useState('');
  const fee = f.type === '刷卡' ? Math.round((+(f.amount) || 0) * CARD_FEE) : 0;
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 400 }}>
        <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, letterSpacing: 4, color: '#C4A882', marginBottom: 8, fontWeight: 600 }}>登記收款</div>
        <div style={{ fontSize: 11, color: '#5C4433', marginBottom: 20 }}>{order.client} · {order.item} · 待收 {fmt(bal)}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Lbl>{['收款方式', <PayTypeRow value={f.type} onChange={v => setF(p => ({ ...p, type: v }))} />]}</Lbl>
          <Lbl>{['收款金額', <input className="inp" type="number" value={f.amount} onChange={e => setF(p => ({ ...p, amount: +e.target.value }))} />]}</Lbl>
          {f.type === '刷卡' && (
            <div style={{ background: '#0A0602', border: '1px solid #2A1A04', borderRadius: 2, padding: '8px 12px', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10, color: '#5C4433' }}>手續費 <b style={{ color: '#E87070' }}>−{fee.toLocaleString()}</b></span>
              <span style={{ fontSize: 10, color: '#5C4433' }}>實際入帳 <b style={{ color: '#6DBF9E' }}>{fmt((+(f.amount) || 0) - fee)}</b></span>
            </div>
          )}
          <Lbl>{['收款日期', <input className="inp" type="date" value={f.date} onChange={e => setF(p => ({ ...p, date: e.target.value }))} />]}</Lbl>
          <Lbl>{['說明', <input className="inp" value={f.note} onChange={e => setF(p => ({ ...p, note: e.target.value }))} />]}</Lbl>
        </div>
        <ErrMsg msg={err} />
        <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn-outline" onClick={onClose}>取消</button>
          <button className="btn-gold" onClick={() => { if (!f.amount) { setErr('請填寫金額'); return; } setErr(''); onSave(f); }}>確認收款</button>
        </div>
      </div>
    </div>
  );
}

function PickModal({ orders, onClose, onPick }) {
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 400 }}>
        <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, letterSpacing: 4, color: '#C4A882', marginBottom: 20, fontWeight: 600 }}>選擇訂單</div>
        {orders.length === 0 && <div style={{ textAlign: 'center', color: '#2A1E12', padding: 30, letterSpacing: 2, fontSize: 12 }}>所有訂單已結清</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {orders.map(o => (
            <div key={o.id} onClick={() => onPick(o)} className="card" style={{ padding: '12px 14px', cursor: 'pointer' }}
              onMouseEnter={e => e.currentTarget.style.borderColor = '#8B7355'}
              onMouseLeave={e => e.currentTarget.style.borderColor = '#2A1E12'}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: 13, color: '#E0D4C0', fontWeight: 600 }}>{o.client}</div>
                  <div style={{ fontSize: 10, color: '#5C4433' }}>{o.item}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, color: '#E8C96D', fontWeight: 600 }}>{fmt(totalDue(o))}</div>
                  <div style={{ fontSize: 9, color: '#2A1E12' }}>待收</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 14, textAlign: 'right' }}><button className="btn-outline" onClick={onClose}>取消</button></div>
      </div>
    </div>
  );
}

function BankModal({ tx, onClose, onSave }) {
  const [f, setF] = useState(tx || { date: today(), type: '存入', amount: '', note: '' });
  const [err, setErr] = useState('');
  const up = (k, v) => setF(p => ({ ...p, [k]: v }));
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 380 }}>
        <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, letterSpacing: 4, color: '#C4A882', marginBottom: 20, fontWeight: 600 }}>{tx ? '編輯紀錄' : '新增銀行紀錄'}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Lbl>{['類型',
            <div style={{ display: 'flex', gap: 6 }}>
              {['存入', '轉出'].map(t => (
                <button key={t} onClick={() => up('type', t)}
                  style={{ flex: 1, padding: '8px', borderRadius: 2, cursor: 'pointer', fontSize: 12, transition: 'all .2s',
                    border: `1px solid ${f.type === t ? (t === '存入' ? '#2A4030' : '#402020') : '#1E1409'}`,
                    background: f.type === t ? (t === '存入' ? '#0A1A10' : '#1A0A0A') : '#080502',
                    color: f.type === t ? (t === '存入' ? '#6DBF9E' : '#E87070') : '#4D3420' }}>
                  {t === '存入' ? '＋ 存入' : '－ 轉出'}
                </button>
              ))}
            </div>
          ]}</Lbl>
          <Lbl>{['金額 (NT$)', <input className="inp" type="number" value={f.amount} onChange={e => up('amount', e.target.value)} />]}</Lbl>
          <Lbl>{['日期', <input className="inp" type="date" value={f.date} onChange={e => up('date', e.target.value)} />]}</Lbl>
          <Lbl>{['備註說明', <input className="inp" value={f.note} onChange={e => up('note', e.target.value)} placeholder="如：5月營收轉入…" />]}</Lbl>
        </div>
        <ErrMsg msg={err} />
        <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn-outline" onClick={onClose}>取消</button>
          <button className="btn-gold" onClick={() => { if (!f.amount) { setErr('請填寫金額'); return; } setErr(''); onSave({ ...f, amount: +f.amount }); }}>儲存</button>
        </div>
      </div>
    </div>
  );
}

function StatsTab({ orders, exps, bank }) {
  const [xlsxMsg, setXlsxMsg] = useState('');

  const monthlyData = useMemo(() => {
    const map = {};
    const add = (m, k, v) => { if (!map[m]) map[m] = { month: m, income: 0, expense: 0, orderCount: 0, orderValue: 0 }; map[m][k] += v; };
    orders.forEach(o => {
      add(o.date.slice(0, 7), 'income', o.deposit);
      add(o.date.slice(0, 7), 'orderCount', 1);
      add(o.date.slice(0, 7), 'orderValue', o.price);
      (o.payments || []).forEach(p => add(p.date.slice(0, 7), 'income', p.amount));
    });
    exps.forEach(e => add(e.date.slice(0, 7), 'expense', e.amount));
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [orders, exps]);

  const expByCategory = useMemo(() => {
    const map = {};
    exps.forEach(e => { if (!map[e.category]) map[e.category] = 0; map[e.category] += e.amount; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [exps]);

  const itemStats = useMemo(() => {
    const map = {};
    orders.forEach(o => { const k = o.item || '其他'; if (!map[k]) map[k] = { count: 0, total: 0 }; map[k].count++; map[k].total += o.price; });
    return Object.entries(map).sort((a, b) => b[1].count - a[1].count);
  }, [orders]);

  const totalRcv = orders.reduce((s, o) => s + totalPaid(o), 0);
  const totalExp = exps.reduce((s, e) => s + e.amount, 0);
  const totalVal = orders.reduce((s, o) => s + o.price, 0);
  const doneCount = orders.filter(o => o.status === '交件').length;
  const avgPrice = orders.length ? Math.round(totalVal / orders.length) : 0;
  const pending = orders.reduce((s, o) => s + totalDue(o), 0);
  const maxBar = Math.max(...monthlyData.map(d => Math.max(d.income, d.expense)), 1);
  const maxExpCat = Math.max(...expByCategory.map(([, v]) => v), 1);

  const doExport = (type) => {
    const XLSX = window.XLSX;
    if (!XLSX) { setXlsxMsg('Excel 套件載入中，請稍後再試'); setTimeout(() => setXlsxMsg(''), 3000); return; }
    const wb = XLSX.utils.book_new();
    if (type === 'full' || type === 'monthly') {
      const rows = [['月份', '收入', '支出', '利潤', '訂單數', '訂單總額'],
        ...monthlyData.map(d => [d.month.replace('-', '年') + '月', d.income, d.expense, d.income - d.expense, d.orderCount, d.orderValue])
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws, '月份收支');
    }
    if (type === 'full' || type === 'orders') {
      const rows = [['編號', '客戶', '品項', '布料', '總價', '已收', '尾款', '進度', '接單日', '試穿日', '使用日', '寄件日', '到貨日', '備註'],
        ...orders.map(o => [o.id, o.client, o.item, o.fabric || '', o.price, totalPaid(o), totalDue(o), o.status, o.date, o.fittingDate || '', o.useDate || '', o.shipDate || '', o.arrivalDate || '', o.note || ''])
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 9 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws, '訂單明細');
    }
    if (type === 'full') {
      const erows = [['日期', '類別', '金額', '說明'], ...exps.map(e => [e.date, e.category, e.amount, e.note])];
      const ws = XLSX.utils.aoa_to_sheet(erows); ws['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 24 }];
      XLSX.utils.book_append_sheet(wb, ws, '支出明細');
      if (bank && bank.length > 0) {
        const brows = [['日期', '類型', '金額', '備註'], ...[...bank].sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type, t.amount, t.note || ''])];
        const ws2 = XLSX.utils.aoa_to_sheet(brows); ws2['!cols'] = [{ wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 24 }];
        XLSX.utils.book_append_sheet(wb, ws2, '銀行紀錄');
      }
    }
    XLSX.writeFile(wb, type === 'orders' ? '西裝訂單明細.xlsx' : '西裝店完整報表.xlsx');
  };

  return (
    <div className="fade-in">
      <div className="row-flex" style={{ marginBottom: 20, justifyContent: 'flex-end', gap: 8 }}>
        {xlsxMsg && <span style={{ fontSize: 10, color: '#E87070' }}>{xlsxMsg}</span>}
        <button className="btn-outline" onClick={() => doExport('orders')}>⬇ 匯出訂單 Excel</button>
        <button className="btn-gold" onClick={() => doExport('full')}>⬇ 匯出完整報表</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginBottom: 24 }}>
        {[
          { l: '訂單總數', v: orders.length + ' 件', c: '#C4A882' },
          { l: '交件完成', v: doneCount + ' 件', c: '#6DBF9E' },
          { l: '平均單價', v: fmt(avgPrice), c: '#C4A882' },
          { l: '待收尾款', v: fmt(pending), c: pending > 0 ? '#E8C96D' : '#6DBF9E' },
          { l: '毛利率', v: totalRcv ? Math.round((totalRcv - totalExp) / totalRcv * 100) + '%' : '—', c: totalRcv > totalExp ? '#6DBF9E' : '#E87070' }
        ].map(k => (
          <div key={k.l} className="kpi-card" style={{ '--accent': k.c }}>
            <div style={{ fontSize: 8, color: '#3D2A18', letterSpacing: 2, marginBottom: 8, textTransform: 'uppercase' }}>{k.l}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: k.c }}>{k.v}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 22, marginBottom: 16 }}>
        <div className="section-title">月份收支走勢</div>
        {monthlyData.length === 0 && <div style={{ textAlign: 'center', color: '#1E1409', padding: 30, letterSpacing: 2 }}>尚無資料</div>}
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: Math.max(monthlyData.length * 90, 380), padding: '0 4px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 180, marginBottom: 8 }}>
              {monthlyData.map(d => {
                const ih = Math.round((d.income / maxBar) * 160);
                const eh = Math.round((d.expense / maxBar) * 160);
                const pf = d.income - d.expense;
                return (
                  <div key={d.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                    <div style={{ fontSize: 9, color: pf >= 0 ? '#6DBF9E' : '#E87070', marginBottom: 4, fontWeight: 600 }}>{pf >= 0 ? '+' : ''}{Math.round(pf / 1000)}K</div>
                    <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', width: '100%', justifyContent: 'center' }}>
                      <div title={`收入 ${fmt(d.income)}`}
                        style={{ width: '42%', height: ih || 2, background: 'linear-gradient(180deg,#6DBF9E,#2A6048)', borderRadius: '2px 2px 0 0', minHeight: 2, cursor: 'help' }} />
                      <div title={`支出 ${fmt(d.expense)}`}
                        style={{ width: '42%', height: eh || 2, background: 'linear-gradient(180deg,#E87070,#8B2020)', borderRadius: '2px 2px 0 0', minHeight: 2, cursor: 'help' }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 10, borderTop: '1px solid #1A1008', paddingTop: 8 }}>
              {monthlyData.map(d => <div key={d.month} style={{ flex: 1, textAlign: 'center', fontSize: 9, color: '#3D2A18' }}>{d.month.slice(5)}月</div>)}
            </div>
          </div>
        </div>
        <div className="row-flex" style={{ marginTop: 12, gap: 14, justifyContent: 'center' }}>
          <div className="row-flex" style={{ gap: 5 }}><div style={{ width: 10, height: 10, borderRadius: 1, background: '#6DBF9E' }} /><span style={{ fontSize: 10, color: '#4D3420' }}>收入</span></div>
          <div className="row-flex" style={{ gap: 5 }}><div style={{ width: 10, height: 10, borderRadius: 1, background: '#E87070' }} /><span style={{ fontSize: 10, color: '#4D3420' }}>支出</span></div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <div className="section-title">支出類別分析</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {expByCategory.map(([c, amt], i) => (
              <div key={c}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div className="row-flex" style={{ gap: 5 }}>
                    <div style={{ width: 6, height: 6, borderRadius: 1, background: EXP_COLORS[i % EXP_COLORS.length], flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: '#8B7355' }}>{c}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: 11, color: '#E0D4C0', fontWeight: 600 }}>{fmt(amt)}</span>
                    <span style={{ fontSize: 9, color: '#2A1E12', marginLeft: 5 }}>{Math.round(amt / totalExp * 100)}%</span>
                  </div>
                </div>
                <div style={{ height: 4, background: '#0E0904', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(amt / maxExpCat) * 100}%`, background: EXP_COLORS[i % EXP_COLORS.length], borderRadius: 2, transition: 'width .6s ease' }} />
                </div>
              </div>
            ))}
            {!expByCategory.length && <div style={{ textAlign: 'center', color: '#1E1409', padding: 20, fontSize: 11 }}>尚無支出資料</div>}
          </div>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <div className="section-title">品項銷售統計</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {itemStats.map(([item, { count, total }]) => (
              <div key={item} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#080502', borderRadius: 2, padding: '9px 12px' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#E0D4C0', fontWeight: 600 }}>{item}</div>
                  <div style={{ fontSize: 9, color: '#2A1E12', marginTop: 1 }}>{count} 件訂單</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: '#C4A882', fontWeight: 600 }}>{fmt(total)}</div>
                  <div style={{ fontSize: 9, color: '#2A1E12' }}>均 {fmt(Math.round(total / count))}</div>
                </div>
              </div>
            ))}
            {!itemStats.length && <div style={{ textAlign: 'center', color: '#1E1409', padding: 20, fontSize: 11 }}>尚無訂單資料</div>}
          </div>
        </div>
      </div>
      <div className="card" style={{ padding: 20 }}>
        <div className="section-title">月份收支明細表</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, minWidth: 580 }}>
            <thead>
              <tr>{['月份', '收入', '支出', '利潤', '訂單數', '訂單總額'].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '7px 10px', borderBottom: '1px solid #1A1008', color: '#3D2A18', fontWeight: 400, letterSpacing: 1.5, fontSize: 8, textTransform: 'uppercase' }}>{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {monthlyData.map((d, i) => {
                const pf = d.income - d.expense;
                return (
                  <tr key={d.month} style={{ background: i % 2 === 0 ? 'transparent' : '#0A0602' }}>
                    <td style={{ padding: '9px 10px', color: '#8B7355', fontWeight: 600 }}>{d.month.replace('-', '年')}月</td>
                    <td style={{ padding: '9px 10px', color: '#6DBF9E' }}>{fmt(d.income)}</td>
                    <td style={{ padding: '9px 10px', color: '#E87070' }}>{fmt(d.expense)}</td>
                    <td style={{ padding: '9px 10px', color: pf >= 0 ? '#6DBF9E' : '#E87070', fontWeight: 600 }}>{pf >= 0 ? '+' : '-'}{fmt(Math.abs(pf))}</td>
                    <td style={{ padding: '9px 10px', color: '#6B5340' }}>{d.orderCount} 件</td>
                    <td style={{ padding: '9px 10px', color: '#C4A882' }}>{fmt(d.orderValue)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '1px solid #2A1E12' }}>
                <td style={{ padding: '9px 10px', color: '#4D3420', fontSize: 9, textTransform: 'uppercase', letterSpacing: 1 }}>合計</td>
                <td style={{ padding: '9px 10px', color: '#6DBF9E', fontWeight: 700 }}>{fmt(monthlyData.reduce((s, d) => s + d.income, 0))}</td>
                <td style={{ padding: '9px 10px', color: '#E87070', fontWeight: 700 }}>{fmt(monthlyData.reduce((s, d) => s + d.expense, 0))}</td>
                <td style={{ padding: '9px 10px', color: '#6DBF9E', fontWeight: 700 }}>{(() => { const p = monthlyData.reduce((s, d) => s + d.income - d.expense, 0); return (p >= 0 ? '+' : '-') + fmt(Math.abs(p)); })()}</td>
                <td style={{ padding: '9px 10px', color: '#6B5340', fontWeight: 700 }}>{monthlyData.reduce((s, d) => s + d.orderCount, 0)} 件</td>
                <td style={{ padding: '9px 10px', color: '#C4A882', fontWeight: 700 }}>{fmt(monthlyData.reduce((s, d) => s + d.orderValue, 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
