import { useEffect, useState } from "react";
import api from "../api/client";

const AMOUNTS = [200, 500, 1000, 2000];
const METHODS = [
  { id: "GPAY", label: "GPay", hint: "Google Pay UPI" },
  { id: "PAYTM", label: "Paytm", hint: "Paytm UPI / wallet" },
  { id: "PHONEPE", label: "PhonePe", hint: "PhonePe UPI" },
  { id: "UPI", label: "Other UPI", hint: "Any UPI app" },
  { id: "CARD", label: "Card", hint: "Debit or credit card" },
];

function payLink(method, amount) {
  const params = new URLSearchParams({
    pa: "dabbaflow@upi",
    pn: "DabbaFlow",
    am: String(amount),
    cu: "INR",
    tn: "DabbaFlow wallet top-up",
  });
  if (method === "GPAY") return `tez://upi/pay?${params}`;
  if (method === "PAYTM") return `paytmmp://pay?${params}`;
  if (method === "PHONEPE") return `phonepe://pay?${params}`;
  if (method === "UPI") return `upi://pay?${params}`;
  return null;
}

export default function Wallet() {
  const [wallet, setWallet] = useState({ balance: 0, logs: [] });
  const [amount, setAmount] = useState(500);
  const [method, setMethod] = useState("GPAY");
  const [step, setStep] = useState("pick");
  const [error, setError] = useState("");

  async function load() {
    const { data } = await api.get("/api/account/wallet");
    setWallet(data);
  }

  useEffect(() => {
    load();
  }, []);

  function startPay() {
    setError("");
    setStep("pay");
    const link = payLink(method, amount);
    if (link && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
      window.location.href = link;
    }
  }

  async function confirmPay() {
    setError("");
    try {
      await api.post("/api/account/wallet/topup", { amount, method });
      setStep("pick");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Payment could not be added");
    }
  }

  const chosen = METHODS.find((item) => item.id === method);

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-xs uppercase tracking-[0.2em] text-rust">Wallet</p>
      <h1 className="mt-2 font-display text-4xl">Your wallet</h1>
      <p className="mt-2 text-sm text-ink/55">Starts at ₹0. Add money with GPay, Paytm, PhonePe, UPI, or card.</p>
      <div className="paper-card mt-6 rounded-3xl p-6">
        <p className="text-xs uppercase tracking-wider text-ink/45">Balance</p>
        <p className="mt-2 font-display text-4xl">₹{wallet.balance}</p>
      </div>

      {step === "pick" && (
        <section className="paper-card mt-6 space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-2xl">Add money</h2>
          <div className="flex flex-wrap gap-2">
            {AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(value)}
                className={`rounded-full px-4 py-2 text-sm ${amount === value ? "bg-ink text-cream" : "border border-ink/10"}`}
              >
                ₹{value}
              </button>
            ))}
          </div>
          <label className="block text-sm">
            Other amount
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
              className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/80 px-4 py-3"
            />
          </label>
          <p className="text-sm text-ink/60">Pay with</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {METHODS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMethod(item.id)}
                className={`rounded-2xl border px-4 py-3 text-left ${method === item.id ? "border-rust bg-rust/5" : "border-ink/10"}`}
              >
                <p className="font-medium">{item.label}</p>
                <p className="text-xs text-ink/50">{item.hint}</p>
              </button>
            ))}
          </div>
          <button type="button" onClick={startPay} className="w-full rounded-full bg-ink py-3 text-cream">
            Continue to {chosen.label}
          </button>
        </section>
      )}

      {step === "pay" && (
        <section className="paper-card mt-6 space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-2xl">Pay ₹{amount} with {chosen.label}</h2>
          <p className="text-sm leading-6 text-ink/65">
            On your phone, this opens {chosen.label}. Pay to DabbaFlow, then confirm below so the
            amount is added to your wallet.
          </p>
          <p className="rounded-2xl bg-sand px-4 py-3 text-sm">UPI ID · dabbaflow@upi</p>
          {error && <p className="text-sm text-rust">{error}</p>}
          <button type="button" onClick={confirmPay} className="w-full rounded-full bg-ink py-3 text-cream">
            I have paid · add ₹{amount}
          </button>
          <button type="button" onClick={() => setStep("pick")} className="w-full text-sm text-ink/50">
            Choose another method
          </button>
        </section>
      )}

      <ul className="mt-6 space-y-2">
        {wallet.logs.map((log) => (
          <li key={log.id} className="paper-card flex justify-between rounded-2xl px-4 py-3 text-sm">
            <span>{log.reason}</span>
            <span className={log.type === "CREDIT" ? "text-leaf" : "text-rust"}>
              {log.type === "CREDIT" ? "+" : "-"}₹{log.amount}
            </span>
          </li>
        ))}
        {wallet.logs.length === 0 && <p className="text-sm text-ink/50">No payments yet.</p>}
      </ul>
    </div>
  );
}
