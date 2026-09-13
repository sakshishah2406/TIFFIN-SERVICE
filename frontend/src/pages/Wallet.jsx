import { useEffect, useState } from "react";
import api from "../api/client";

export default function Wallet() {
  const [wallet, setWallet] = useState({ balance: 0, logs: [] });

  async function load() {
    const { data } = await api.get("/api/account/wallet");
    setWallet(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function topUp() {
    await api.post("/api/account/wallet/topup", { amount: 500 });
    await load();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-4xl">Dummy wallet</h1>
      <div className="paper-card mt-6 flex items-center justify-between rounded-3xl p-6">
        <p className="font-display text-3xl">₹{wallet.balance}</p>
        <button type="button" onClick={topUp} className="rounded-full bg-ink px-4 py-2 text-sm text-cream">
          Add ₹500
        </button>
      </div>
      <ul className="mt-6 space-y-2">
        {wallet.logs.map((log) => (
          <li key={log.id} className="paper-card flex justify-between rounded-2xl px-4 py-3 text-sm">
            <span>{log.reason}</span>
            <span className={log.type === "CREDIT" ? "text-leaf" : "text-rust"}>
              {log.type === "CREDIT" ? "+" : "-"}₹{log.amount}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
