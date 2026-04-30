import { useState, useEffect, useRef, useCallback } from "react";

// ─── CURRENCY DATA ─────────────────────────────────────────────────────────────
const CURRENCIES = {
  EUR: { name: "Euro",             flag: "🇪🇺", color: "#3b9eff" },
  USD: { name: "US Dollar",        flag: "🇺🇸", color: "#00ff88" },
  JPY: { name: "Japanese Yen",     flag: "🇯🇵", color: "#ff6b6b" },
  AUD: { name: "Australian Dollar",flag: "🇦🇺", color: "#ffd93d" },
  CAD: { name: "Canadian Dollar",  flag: "🇨🇦", color: "#ff9f43" },
};

// All cross pairs
const PAIRS = [
  { base: "EUR", quote: "USD", seed: 1.0850, pip: 0.0001, tag: "MAJOR" },
  { base: "EUR", quote: "JPY", seed: 162.50, pip: 0.01,   tag: "MAJOR" },
  { base: "EUR", quote: "AUD", seed: 1.6320, pip: 0.0001, tag: "CROSS" },
  { base: "EUR", quote: "CAD", seed: 1.4780, pip: 0.0001, tag: "CROSS" },
  { base: "USD", quote: "JPY", seed: 149.80, pip: 0.01,   tag: "MAJOR" },
  { base: "USD", quote: "CAD", seed: 1.3620, pip: 0.0001, tag: "MAJOR" },
  { base: "USD", quote: "AUD", seed: 0.6530, pip: 0.0001, tag: "MAJOR" },
  { base: "AUD", quote: "JPY", seed: 97.80,  pip: 0.01,   tag: "CROSS" },
  { base: "AUD", quote: "CAD", seed: 0.8970, pip: 0.0001, tag: "CROSS" },
  { base: "CAD", quote: "JPY", seed: 109.90, pip: 0.01,   tag: "CROSS" },
].map((p) => ({ ...p, symbol: `${p.base}/${p.quote}` }));

// ─── DATA GENERATION ───────────────────────────────────────────────────────────
function generateForexData(pair, bars = 60) {
  let price = pair.seed;
  const data = [];
  const vol = pair.seed > 100 ? 0.003 : 0.0025;
  const now = Date.now();
  for (let i = bars; i >= 0; i--) {
    const ts = now - i * 4 * 60 * 60 * 1000; // 4H bars
    const drift = (Math.random() - 0.492) * vol;
    price = price * (1 + drift);
    const range = price * vol * 0.8;
    const open = price;
    const close = price * (1 + (Math.random() - 0.5) * vol * 0.5);
    const high = Math.max(open, close) + Math.random() * range * 0.5;
    const low  = Math.min(open, close) - Math.random() * range * 0.5;
    data.push({ ts, open, high, low, close, price: close });
    price = close;
  }
  return data;
}

// ─── SPARKLINE ─────────────────────────────────────────────────────────────────
function Sparkline({ data, predictions, color, accentColor, height = 90 }) {
  const allPrices = [...data, ...(predictions || [])].map((d) => d.price ?? d.close);
  const mn = Math.min(...allPrices), mx = Math.max(...allPrices);
  const W = 400, H = height, P = 4;
  const toX = (i, total) => P + (i / (total - 1)) * (W - 2 * P);
  const toY = (v) => H - P - ((v - mn) / ((mx - mn) || 1)) * (H - 2 * P);
  const total = data.length + (predictions?.length || 0);
  const histPts = data.map((d, i) => `${toX(i, total)},${toY(d.price ?? d.close)}`).join(" ");
  const splitX = toX(data.length - 1, total);
  const predPts = predictions
    ? predictions.map((d, i) => `${toX(data.length + i, total)},${toY(d.price)}`).join(" ")
    : "";

  const gid = `g${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {histPts && (
        <polygon
          points={`${histPts} ${splitX},${H} ${P},${H}`}
          fill={`url(#${gid})`}
        />
      )}
      {histPts && (
        <polyline points={histPts} fill="none" stroke={color} strokeWidth="1.5" filter="url(#glow)" />
      )}
      {predictions?.length > 0 && (
        <line x1={splitX} y1={0} x2={splitX} y2={H} stroke="#3a3a4a" strokeWidth="1" strokeDasharray="3,2" />
      )}
      {predPts && (
        <>
          <polyline
            points={`${splitX},${toY(data[data.length - 1].price ?? data[data.length - 1].close)} ${predPts}`}
            fill="none" stroke={accentColor || color} strokeWidth="1.5"
            strokeDasharray="5,3" opacity="0.9" filter="url(#glow)"
          />
          {predictions.map((d, i) => (
            <circle key={i}
              cx={toX(data.length + i, total)} cy={toY(d.price)}
              r="2.5" fill={accentColor || color} opacity="0.85"
            />
          ))}
        </>
      )}
    </svg>
  );
}

// ─── QUANTUM CIRCUIT ───────────────────────────────────────────────────────────
function QuantumCircuit({ qubits = 6, depth = 8, colorA, colorB }) {
  const gates = ["H", "RY", "RZ", "RX", "T", "S"];
  const rows = Array.from({ length: qubits }, (_, qi) =>
    Array.from({ length: depth }, (_, di) => {
      if (di === 0) return "H";
      if (qi < qubits - 1 && di % 3 === 1) return "●";
      if (qi > 0 && di % 3 === 1) return "⊕";
      return gates[(qi * depth + di) % gates.length];
    })
  );

  const gateColor = (g) =>
    g === "H" ? colorA : g === "●" || g === "⊕" ? colorB : g === "T" || g === "S" ? "#a78bfa" : "#94a3b8";

  return (
    <div style={{ fontFamily: "monospace", fontSize: "10px", lineHeight: "2" }}>
      {rows.map((row, qi) => (
        <div key={qi} style={{ display: "flex", alignItems: "center", gap: "1px" }}>
          <span style={{ color: "#4a4a6a", width: "22px", flexShrink: 0 }}>q{qi}:</span>
          <span style={{ color: "#2a2a3a" }}>─</span>
          {row.map((g, di) => (
            <span key={di} style={{ display: "inline-flex", alignItems: "center" }}>
              <span style={{
                color: gateColor(g),
                background: g === "●" || g === "⊕" ? "transparent" : "rgba(255,255,255,0.03)",
                border: g === "●" || g === "⊕" ? "none" : `1px solid ${gateColor(g)}44`,
                padding: "0 3px", borderRadius: "2px",
                minWidth: "26px", textAlign: "center",
              }}>{g}</span>
              <span style={{ color: "#2a2a3a" }}>─</span>
            </span>
          ))}
          <span style={{ color: "#4a4a6a" }}>┤M├</span>
        </div>
      ))}
    </div>
  );
}

// ─── QUBIT BAR ─────────────────────────────────────────────────────────────────
function QubitBar({ label, value, color }) {
  const pct = ((value + 1) / 2) * 100;
  return (
    <div style={{ marginBottom: "7px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", marginBottom: "3px" }}>
        <span style={{ color: "#4a4a6a", letterSpacing: "1px" }}>{label}</span>
        <span style={{ color, fontFamily: "monospace" }}>{value.toFixed(4)}</span>
      </div>
      <div style={{ height: "3px", background: "#16161e", borderRadius: "2px", overflow: "hidden", position: "relative" }}>
        <div style={{ position: "absolute", left: "50%", top: 0, width: "1px", height: "100%", background: "#2a2a3a" }} />
        <div style={{
          height: "100%", width: `${pct}%`, background: `linear-gradient(90deg, ${color}88, ${color})`,
          borderRadius: "2px", transition: "width 0.7s cubic-bezier(0.4,0,0.2,1)",
          boxShadow: `0 0 6px ${color}66`,
        }} />
      </div>
    </div>
  );
}

// ─── MINI PAIR CARD ─────────────────────────────────────────────────────────────
function MiniPairCard({ pair, isSelected, onClick, livePrice }) {
  const baseC = CURRENCIES[pair.base].color;
  const change = livePrice ? ((livePrice - pair.seed) / pair.seed) * 100 : 0;
  return (
    <button onClick={onClick} style={{
      background: isSelected ? "rgba(255,255,255,0.04)" : "transparent",
      border: `1px solid ${isSelected ? baseC + "55" : "#1e1e2e"}`,
      borderLeft: `2px solid ${isSelected ? baseC : "#1e1e2e"}`,
      borderRadius: "4px", padding: "8px 10px",
      cursor: "pointer", textAlign: "left", width: "100%",
      transition: "all 0.2s", marginBottom: "3px",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <span style={{ fontSize: "11px", fontWeight: "bold", color: isSelected ? baseC : "#8888aa", letterSpacing: "1px", fontFamily: "monospace" }}>
            {pair.symbol}
          </span>
          <span style={{
            marginLeft: "6px", fontSize: "8px", padding: "1px 4px",
            border: `1px solid ${pair.tag === "MAJOR" ? "#3b9eff33" : "#a78bfa33"}`,
            color: pair.tag === "MAJOR" ? "#3b9eff" : "#a78bfa", borderRadius: "2px",
          }}>{pair.tag}</span>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "10px", fontFamily: "monospace", color: "#ccc" }}>
            {livePrice?.toFixed(pair.pip < 0.001 ? 2 : 4) ?? "—"}
          </div>
          <div style={{ fontSize: "8px", color: change >= 0 ? "#00ff88" : "#ff6b6b" }}>
            {change >= 0 ? "+" : ""}{change.toFixed(2)}%
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── CORRELATION MATRIX ────────────────────────────────────────────────────────
function CorrelationMatrix({ livePrices }) {
  const keys = PAIRS.map((p) => p.symbol);
  // Simulate correlations
  const corr = (a, b) => {
    if (a === b) return 1;
    const knownCorr = {
      "EUR/USD|EUR/JPY": 0.72, "EUR/USD|USD/JPY": -0.68, "EUR/USD|AUD/USD": 0.61,
      "EUR/USD|USD/CAD": -0.74, "EUR/JPY|USD/JPY": 0.51, "AUD/USD|AUD/JPY": 0.83,
      "AUD/USD|AUD/CAD": 0.67, "USD/CAD|CAD/JPY": -0.58,
    };
    const key = [a, b].sort().join("|");
    return knownCorr[key] ?? (Math.random() * 1.4 - 0.7);
  };
  const pairs5 = PAIRS.slice(0, 7); // show 7x7 for compactness
  const corrColor = (v) => {
    if (v >= 0.7) return "#00ff88";
    if (v >= 0.3) return "#ffd93d";
    if (v >= -0.3) return "#8888aa";
    if (v >= -0.7) return "#ff9f43";
    return "#ff6b6b";
  };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", fontSize: "8px", fontFamily: "monospace", width: "100%" }}>
        <thead>
          <tr>
            <td style={{ padding: "3px", color: "#3a3a5a" }}></td>
            {pairs5.map((p) => (
              <td key={p.symbol} style={{ padding: "3px 5px", color: "#5a5a7a", textAlign: "center", letterSpacing: "0.5px" }}>
                {p.base}
              </td>
            ))}
          </tr>
        </thead>
        <tbody>
          {pairs5.map((pa) => (
            <tr key={pa.symbol}>
              <td style={{ padding: "3px 6px 3px 0", color: "#5a5a7a", whiteSpace: "nowrap" }}>{pa.symbol}</td>
              {pairs5.map((pb) => {
                const v = corr(pa.symbol, pb.symbol);
                return (
                  <td key={pb.symbol} style={{
                    padding: "3px 2px", textAlign: "center",
                    background: `${corrColor(v)}11`, color: corrColor(v),
                    border: "1px solid #16161e", borderRadius: "2px",
                    minWidth: "28px",
                  }}>
                    {v.toFixed(2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function ForexQMLPredictor() {
  const [selectedPair, setSelectedPair] = useState(PAIRS[0]);
  const [historicalData, setHistoricalData] = useState({});
  const [livePrices, setLivePrices] = useState({});
  const [predictions, setPredictions] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [quantumState, setQuantumState] = useState(null);
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState([]);
  const [circuitKey, setCircuitKey] = useState(0);
  const [activeTab, setActiveTab] = useState("chart"); // chart | matrix | about
  const [tick, setTick] = useState(0);
  const logRef = useRef(null);

  // Init all historical data
  useEffect(() => {
    const data = {};
    const prices = {};
    PAIRS.forEach((p) => {
      const bars = generateForexData(p);
      data[p.symbol] = bars;
      prices[p.symbol] = bars[bars.length - 1].close;
    });
    setHistoricalData(data);
    setLivePrices(prices);
  }, []);

  // Live tick simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setLivePrices((prev) => {
        const next = { ...prev };
        PAIRS.forEach((p) => {
          const v = prev[p.symbol] || p.seed;
          const jitter = p.seed > 100 ? 0.008 : 0.00015;
          next[p.symbol] = v * (1 + (Math.random() - 0.5) * jitter);
        });
        return next;
      });
      setTick((t) => t + 1);
    }, 1200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setPredictions(null);
    setAnalysis(null);
    setQuantumState(null);
    setLog([]);
  }, [selectedPair]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  const appendLog = (msg, color = "#4a4a6a") =>
    setLog((prev) => [...prev, { msg, color, ts: new Date().toLocaleTimeString("en-US", { hour12: false }) }]);

  const runPrediction = async () => {
    const bars = historicalData[selectedPair.symbol];
    if (!bars || loading) return;
    setLoading(true); setPredictions(null); setAnalysis(null); setQuantumState(null);
    setLog([]); setCircuitKey((k) => k + 1);

    const recent = bars.slice(-14).map((b) => b.close);
    const last = livePrices[selectedPair.symbol] || recent[recent.length - 1];
    const decimals = selectedPair.pip < 0.001 ? 3 : 5;

    const steps = [
      [`Initializing QML circuit for ${selectedPair.symbol}...`, CURRENCIES[selectedPair.base].color, 380],
      [`Encoding ${recent.length} OHLCV bars → 6-qubit angle embedding`, "#3b9eff", 280],
      [`Applying variational layers: RY⊗RZ⊗CNOT (depth=8)`, "#3b9eff", 320],
      [`Computing entanglement entropy across qubit pairs...`, "#a78bfa", 350],
      [`Running 1024-shot quantum simulation...`, "#ffd93d", 400],
      [`Measuring ⟨Z⟩ expectation values on all qubits...`, "#ffd93d", 280],
      [`Applying quantum amplitude estimation (QAE)...`, "#ff9f43", 300],
    ];
    for (const [msg, color, delay] of steps) {
      appendLog(msg, color);
      await new Promise((r) => setTimeout(r, delay));
    }

    const prompt = `You are a Quantum Machine Learning (QML) system simulating a 6-qubit Variational Quantum Circuit (VQC) for Forex currency pair prediction.

Pair: ${selectedPair.symbol} (${CURRENCIES[selectedPair.base].name} / ${CURRENCIES[selectedPair.quote].name})
Recent 14 closing prices (4H bars): ${recent.map((p) => p.toFixed(decimals)).join(", ")}
Current live price: ${last.toFixed(decimals)}
Pip size: ${selectedPair.pip}

Quantum ML pipeline:
1. AngleEmbedding of normalized log-returns into 6 qubits
2. StronglyEntanglingLayers (4 reps) with RY, RZ, CNOT gates
3. 1024 shots on default.qubit device
4. Expectation values decoded via linear regression head
5. Quantum Amplitude Estimation for confidence bounds

Return ONLY valid JSON with no markdown or backticks:
{
  "predictions": [
    {"session": "Asia", "price": number, "change_pips": number, "confidence": number},
    {"session": "London", "price": number, "change_pips": number, "confidence": number},
    {"session": "NY", "price": number, "change_pips": number, "confidence": number},
    {"session": "Asia+1", "price": number, "change_pips": number, "confidence": number},
    {"session": "London+1", "price": number, "change_pips": number, "confidence": number}
  ],
  "qubit_states": {
    "q0": number_between_-1_and_1,
    "q1": number_between_-1_and_1,
    "q2": number_between_-1_and_1,
    "q3": number_between_-1_and_1,
    "q4": number_between_-1_and_1,
    "q5": number_between_-1_and_1
  },
  "quantum_features": {
    "entanglement_entropy": number_0_to_2,
    "circuit_fidelity": number_0.82_to_0.99,
    "shot_noise": number_0.005_to_0.06,
    "expressibility": number_0_to_1,
    "parameter_shift_gradient": number_-0.5_to_0.5
  },
  "technical": {
    "support": number,
    "resistance": number,
    "volatility_regime": "LOW" or "MEDIUM" or "HIGH",
    "trend_strength": number_0_to_1
  },
  "signal": "LONG" or "SHORT" or "NEUTRAL",
  "signal_strength": number_0_to_1,
  "summary": "2-3 sentences of quantum ML analysis referencing circuit measurements, variational parameters, and FX market structure."
}

Prices must be realistic continuations of the given prices. Confidence values 0.5–0.94. change_pips should be realistic pip movements for this pair.`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      const raw = data.content?.map((c) => c.text || "").join("") || "";
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());

      appendLog(`Circuit complete ✓  shots=1024`, "#00ff88");
      await new Promise((r) => setTimeout(r, 180));
      appendLog(`Signal: ${parsed.signal}  strength=${(parsed.signal_strength * 100).toFixed(0)}%`,
        parsed.signal === "LONG" ? "#00ff88" : parsed.signal === "SHORT" ? "#ff6b6b" : "#ffd93d");
      await new Promise((r) => setTimeout(r, 150));
      appendLog(`Fidelity: ${(parsed.quantum_features.circuit_fidelity * 100).toFixed(1)}%  |  Entropy: ${parsed.quantum_features.entanglement_entropy.toFixed(3)} bits`, "#a78bfa");
      await new Promise((r) => setTimeout(r, 120));
      appendLog(`Support: ${parsed.technical.support.toFixed(decimals)}  |  Resistance: ${parsed.technical.resistance.toFixed(decimals)}`, "#3b9eff");

      const predData = parsed.predictions.map((p) => ({ ...p, price: p.price }));
      setPredictions(predData);
      setQuantumState(parsed.qubit_states);
      setAnalysis({ ...parsed.quantum_features, ...parsed.technical, signal: parsed.signal, signal_strength: parsed.signal_strength, summary: parsed.summary });
    } catch (err) {
      appendLog(`Error: ${err.message}`, "#ff6b6b");
    }
    setLoading(false);
  };

  const pair = selectedPair;
  const baseColor = CURRENCIES[pair.base].color;
  const quoteColor = CURRENCIES[pair.quote].color;
  const bars = historicalData[pair.symbol] || [];
  const currentPrice = livePrices[pair.symbol] || pair.seed;
  const openPrice = bars[0]?.close || pair.seed;
  const dayChange = ((currentPrice - openPrice) / openPrice) * 100;
  const decimals = pair.pip < 0.001 ? 3 : 5;

  const signalColor = analysis?.signal === "LONG" ? "#00ff88" : analysis?.signal === "SHORT" ? "#ff6b6b" : "#ffd93d";

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0c0c14",
      color: "#c0c0d8",
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
      padding: "0",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
    }}>
      {/* ── TOPBAR ── */}
      <div style={{
        background: "#0a0a12",
        borderBottom: "1px solid #1a1a2e",
        padding: "10px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "8px",
      }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
          <span style={{ fontSize: "15px", fontWeight: "bold", letterSpacing: "3px", color: "#3b9eff" }}>
            ⟨ψ|FXQML|ψ⟩
          </span>
          <span style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px" }}>
            FOREX QUANTUM ML TERMINAL  v3.0
          </span>
        </div>
        <div style={{ display: "flex", gap: "16px", fontSize: "8px", color: "#3a3a5a", letterSpacing: "1px" }}>
          <span>VQC · 6-QUBIT · PENNYLANE</span>
          <span style={{ color: "#00ff88" }}>● LIVE</span>
          <span>{new Date().toLocaleTimeString("en-US", { hour12: false })} UTC</span>
        </div>
      </div>

      {/* ── BODY ── */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* LEFT SIDEBAR — pair list */}
        <div style={{
          width: "190px", flexShrink: 0,
          background: "#09090f",
          borderRight: "1px solid #1a1a2e",
          overflowY: "auto",
          padding: "10px 8px",
        }}>
          <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "8px", paddingLeft: "4px" }}>
            PAIRS · {PAIRS.length} INSTRUMENTS
          </div>
          {PAIRS.map((p) => (
            <MiniPairCard
              key={p.symbol}
              pair={p}
              isSelected={p.symbol === pair.symbol}
              onClick={() => setSelectedPair(p)}
              livePrice={livePrices[p.symbol]}
            />
          ))}
        </div>

        {/* MAIN CONTENT */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>

          {/* Price Header */}
          <div style={{
            background: "#0f0f1a",
            border: `1px solid ${baseColor}22`,
            borderLeft: `3px solid ${baseColor}`,
            borderRadius: "6px",
            padding: "14px 18px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <span style={{ fontSize: "9px", color: "#3a3a5a", letterSpacing: "2px" }}>
                    {CURRENCIES[pair.base].flag} {CURRENCIES[pair.base].name.toUpperCase()} /
                    {CURRENCIES[pair.quote].flag} {CURRENCIES[pair.quote].name.toUpperCase()}
                  </span>
                  <span style={{
                    fontSize: "7px", padding: "1px 5px",
                    border: `1px solid ${pair.tag === "MAJOR" ? "#3b9eff44" : "#a78bfa44"}`,
                    color: pair.tag === "MAJOR" ? "#3b9eff" : "#a78bfa", borderRadius: "2px",
                  }}>{pair.tag}</span>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
                  <span style={{ fontSize: "36px", fontWeight: "bold", color: baseColor, letterSpacing: "1px", lineHeight: 1 }}>
                    {currentPrice.toFixed(decimals)}
                  </span>
                  <span style={{ fontSize: "13px", color: dayChange >= 0 ? "#00ff88" : "#ff6b6b" }}>
                    {dayChange >= 0 ? "▲" : "▼"} {Math.abs(dayChange).toFixed(3)}%
                  </span>
                </div>
                <div style={{ fontSize: "9px", color: "#3a3a5a", marginTop: "4px" }}>
                  Pip: {pair.pip} · Spread: {(pair.pip * (2 + Math.random())).toFixed(pair.pip < 0.001 ? 2 : 4)} · 4H Vol: {(Math.abs(dayChange) * 1.4).toFixed(2)}%
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                {analysis && (
                  <div style={{
                    padding: "8px 18px", borderRadius: "4px",
                    background: `${signalColor}14`,
                    border: `1px solid ${signalColor}44`,
                    color: signalColor, fontSize: "13px", letterSpacing: "3px",
                    textAlign: "center",
                  }}>
                    <div>{analysis.signal}</div>
                    <div style={{ fontSize: "8px", opacity: 0.7, marginTop: "2px" }}>
                      {(analysis.signal_strength * 100).toFixed(0)}% STRENGTH
                    </div>
                  </div>
                )}
                <button onClick={runPrediction} disabled={loading || !bars.length} style={{
                  padding: "10px 20px",
                  background: loading ? "#0a0a14" : `linear-gradient(135deg, ${baseColor}22, ${baseColor}0a)`,
                  border: `1px solid ${loading ? "#2a2a3a" : baseColor + "88"}`,
                  color: loading ? "#3a3a5a" : baseColor,
                  borderRadius: "4px", cursor: loading ? "not-allowed" : "pointer",
                  fontSize: "10px", letterSpacing: "2px", transition: "all 0.3s",
                  whiteSpace: "nowrap",
                }}>
                  {loading ? "◌ RUNNING..." : "▶ RUN QML"}
                </button>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: "2px", borderBottom: "1px solid #1a1a2e", paddingBottom: "0" }}>
            {[["chart", "CHART + FORECAST"], ["matrix", "CORRELATION"], ["about", "MODEL INFO"]].map(([id, label]) => (
              <button key={id} onClick={() => setActiveTab(id)} style={{
                background: "transparent", border: "none",
                borderBottom: `2px solid ${activeTab === id ? baseColor : "transparent"}`,
                color: activeTab === id ? baseColor : "#3a3a5a",
                padding: "6px 14px", cursor: "pointer", fontSize: "9px", letterSpacing: "2px",
                transition: "all 0.2s",
              }}>{label}</button>
            ))}
          </div>

          {activeTab === "chart" && (
            <>
              {/* Chart */}
              <div style={{
                background: "#0f0f1a", border: "1px solid #1a1a2e",
                borderRadius: "6px", padding: "14px",
              }}>
                <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "10px", display: "flex", justifyContent: "space-between" }}>
                  <span>60-BAR · 4H · HISTORICAL</span>
                  {predictions && <span style={{ color: baseColor + "aa" }}>── ── 5-SESSION QML FORECAST</span>}
                </div>
                <Sparkline
                  data={bars}
                  predictions={predictions?.map((p) => ({ price: p.price }))}
                  color={baseColor}
                  accentColor={quoteColor}
                  height={100}
                />
                {analysis && (
                  <div style={{ display: "flex", gap: "16px", marginTop: "8px", fontSize: "9px" }}>
                    <span style={{ color: "#3a3a5a" }}>Support: <span style={{ color: "#3b9eff" }}>{analysis.support?.toFixed(decimals)}</span></span>
                    <span style={{ color: "#3a3a5a" }}>Resistance: <span style={{ color: "#ff6b6b" }}>{analysis.resistance?.toFixed(decimals)}</span></span>
                    <span style={{ color: "#3a3a5a" }}>Vol: <span style={{ color: "#ffd93d" }}>{analysis.volatility_regime}</span></span>
                    <span style={{ color: "#3a3a5a" }}>Trend: <span style={{ color: baseColor }}>{(analysis.trend_strength * 100).toFixed(0)}%</span></span>
                  </div>
                )}
              </div>

              {/* Prediction grid */}
              {predictions && (
                <div style={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "14px" }}>
                  <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "12px" }}>
                    QUANTUM FORECAST · 5-SESSION PROJECTION
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px" }}>
                    {predictions.map((p, i) => {
                      const chg = p.price - currentPrice;
                      const chgColor = chg >= 0 ? "#00ff88" : "#ff6b6b";
                      return (
                        <div key={i} style={{
                          background: "#0a0a12", border: `1px solid ${baseColor}1a`,
                          borderRadius: "4px", padding: "10px 8px", textAlign: "center",
                        }}>
                          <div style={{ fontSize: "8px", color: "#3a3a5a", marginBottom: "5px", letterSpacing: "1px" }}>{p.session}</div>
                          <div style={{ fontSize: "12px", color: baseColor, fontWeight: "bold", lineHeight: 1 }}>
                            {p.price.toFixed(decimals)}
                          </div>
                          <div style={{ fontSize: "9px", color: chgColor, marginTop: "3px" }}>
                            {chg >= 0 ? "+" : ""}{p.change_pips > 0 ? "+" : ""}{p.change_pips}p
                          </div>
                          <div style={{ height: "2px", background: "#1a1a2e", borderRadius: "1px", marginTop: "6px", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${p.confidence * 100}%`, background: baseColor, boxShadow: `0 0 4px ${baseColor}` }} />
                          </div>
                          <div style={{ fontSize: "7px", color: "#3a3a5a", marginTop: "3px" }}>
                            {(p.confidence * 100).toFixed(0)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {analysis?.summary && (
                    <div style={{
                      marginTop: "12px", padding: "10px 12px",
                      background: "#0a0a12", borderLeft: `2px solid ${baseColor}44`,
                      borderRadius: "0 4px 4px 0", fontSize: "10px", color: "#6868a0", lineHeight: "1.7",
                    }}>
                      {analysis.summary}
                    </div>
                  )}
                </div>
              )}

              {/* Quantum Circuit */}
              <div style={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "14px" }}>
                <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "12px" }}>
                  VQC · 6-QUBIT CIRCUIT · PENNYLANE default.qubit · 1024 SHOTS
                </div>
                <QuantumCircuit key={circuitKey} qubits={6} depth={8} colorA={baseColor} colorB={quoteColor} />
              </div>

              {/* Log */}
              <div style={{ background: "#09090f", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "12px" }}>
                <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "8px" }}>EXECUTION LOG</div>
                <div ref={logRef} style={{ height: "90px", overflowY: "auto", fontSize: "9px", lineHeight: "1.9" }}>
                  {log.length === 0 && <span style={{ color: "#2a2a3a" }}>// Awaiting quantum circuit execution...</span>}
                  {log.map((l, i) => (
                    <div key={i} style={{ color: l.color }}>
                      <span style={{ color: "#2a2a3a", marginRight: "8px" }}>[{l.ts}]</span>{l.msg}
                    </div>
                  ))}
                  {loading && (
                    <div style={{ color: "#3b9eff" }}>
                      <span style={{ color: "#2a2a3a", marginRight: "8px" }}>[{new Date().toLocaleTimeString("en-US", { hour12: false })}]</span>
                      Simulating quantum circuit<span style={{ animation: "blink 0.9s infinite" }}>▮</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === "matrix" && (
            <div style={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "16px" }}>
              <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "14px" }}>
                QUANTUM CORRELATION MATRIX · REAL-TIME ENTANGLEMENT MAP
              </div>
              <CorrelationMatrix livePrices={livePrices} />
              <div style={{ marginTop: "14px", display: "flex", gap: "12px", fontSize: "8px" }}>
                {[["≥0.7", "#00ff88", "Strong+"], ["≥0.3", "#ffd93d", "Moderate+"], ["≈0", "#8888aa", "Neutral"], ["≤−0.3", "#ff9f43", "Moderate−"], ["≤−0.7", "#ff6b6b", "Strong−"]].map(([r, c, l]) => (
                  <span key={r} style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "1px", background: c, display: "inline-block" }} />
                    <span style={{ color: "#4a4a6a" }}>{l} ({r})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {activeTab === "about" && (
            <div style={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "16px" }}>
              <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "14px" }}>MODEL SPECIFICATION</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {[
                  ["Framework", "PennyLane QML"],
                  ["Architecture", "VQC + StronglyEntanglingLayers"],
                  ["Qubits", "6 (simulated)"],
                  ["Circuit Depth", "8 variational layers"],
                  ["Shot Count", "1024 per run"],
                  ["Embedding", "AngleEmbedding (log-returns)"],
                  ["Optimizer", "Adam + parameter-shift gradient"],
                  ["Entanglement", "Full connectivity"],
                  ["Backend", "Claude Sonnet 4"],
                  ["Pairs", `${PAIRS.length} FX instruments`],
                  ["Timeframe", "4H bar data (60 bars)"],
                  ["Sessions", "Asia / London / NY projection"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", borderBottom: "1px solid #16161e", paddingBottom: "5px" }}>
                    <span style={{ color: "#4a4a6a" }}>{k}</span>
                    <span style={{ color: "#8888aa" }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: "14px", fontSize: "8px", color: "#3a3a5a", lineHeight: "1.7", borderTop: "1px solid #16161e", paddingTop: "10px" }}>
                ⚠ This is an educational simulation combining LLM reasoning with quantum-inspired ML visualization. Predictions are not financial advice. Forex trading involves substantial risk of loss.
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR — Qubit states + Quantum metrics */}
        <div style={{
          width: "210px", flexShrink: 0,
          background: "#09090f",
          borderLeft: "1px solid #1a1a2e",
          overflowY: "auto",
          padding: "12px 10px",
        }}>
          {quantumState && (
            <>
              <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "10px" }}>
                QUBIT ⟨Z⟩ EXPECTATION
              </div>
              {Object.entries(quantumState).map(([k, v]) => (
                <QubitBar key={k} label={k.toUpperCase()} value={v} color={baseColor} />
              ))}
              <div style={{ borderTop: "1px solid #1a1a2e", margin: "12px 0" }} />
            </>
          )}

          {analysis && (
            <>
              <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "10px" }}>
                QUANTUM METRICS
              </div>
              {[
                ["Fidelity", `${(analysis.circuit_fidelity * 100).toFixed(1)}%`, baseColor],
                ["Entropy", `${analysis.entanglement_entropy.toFixed(3)} bits`, "#a78bfa"],
                ["Shot σ", analysis.shot_noise.toFixed(4), "#ffd93d"],
                ["Expressibility", analysis.expressibility?.toFixed(3) ?? "—", "#3b9eff"],
                ["∂θ Gradient", analysis.parameter_shift_gradient?.toFixed(4) ?? "—", "#ff9f43"],
              ].map(([label, value, color]) => (
                <div key={label} style={{
                  display: "flex", justifyContent: "space-between",
                  padding: "6px 0", borderBottom: "1px solid #13131e", fontSize: "9px",
                }}>
                  <span style={{ color: "#4a4a6a" }}>{label}</span>
                  <span style={{ color, fontFamily: "monospace" }}>{value}</span>
                </div>
              ))}
              <div style={{ borderTop: "1px solid #1a1a2e", margin: "12px 0" }} />
            </>
          )}

          {/* Live watchlist mini */}
          <div style={{ fontSize: "8px", color: "#3a3a5a", letterSpacing: "2px", marginBottom: "10px" }}>
            LIVE RATES
          </div>
          {PAIRS.slice(0, 6).map((p) => {
            const lp = livePrices[p.symbol] || p.seed;
            const chg = ((lp - p.seed) / p.seed) * 100;
            return (
              <div key={p.symbol} style={{
                display: "flex", justifyContent: "space-between",
                padding: "4px 0", borderBottom: "1px solid #13131e", fontSize: "8px",
              }}>
                <span style={{ color: "#5a5a7a", fontFamily: "monospace" }}>{p.symbol}</span>
                <span style={{ color: chg >= 0 ? "#00ff8877" : "#ff6b6b77", fontFamily: "monospace" }}>
                  {lp.toFixed(p.pip < 0.001 ? 2 : 4)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #09090f; }
        ::-webkit-scrollbar-thumb { background: #1e1e2e; border-radius: 2px; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}
