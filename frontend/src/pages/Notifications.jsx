import { useEffect, useState } from "react";
import api from "../api/client";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    api.get("/api/account/notifications").then((res) => setNotifications(res.data.notifications));
  }, []);

  async function markRead() {
    await api.post("/api/account/notifications/read");
    const { data } = await api.get("/api/account/notifications");
    setNotifications(data.notifications);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-end justify-between">
        <h1 className="font-display text-4xl">Notifications</h1>
        <button type="button" onClick={markRead} className="text-sm text-rust">Mark read</button>
      </div>
      <ul className="mt-6 space-y-3">
        {notifications.map((note) => (
          <li key={note.id} className="paper-card rounded-3xl p-5">
            <p className="font-medium">{note.title}</p>
            <p className="mt-1 text-sm text-ink/65">{note.message}</p>
            {!note.isRead && <p className="mt-2 text-xs uppercase tracking-wider text-rust">Unread</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
