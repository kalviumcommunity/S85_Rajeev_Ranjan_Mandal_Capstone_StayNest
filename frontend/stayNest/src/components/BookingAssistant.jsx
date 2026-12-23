import { useEffect, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  ArrowUpIcon, CalendarDaysIcon, ChatBubbleLeftRightIcon, XMarkIcon,
} from "@heroicons/react/24/outline";
import { useLocation, useNavigate } from "react-router-dom";
import { assistantBookingPath, saveAssistantDraft } from "../utils/assistantBookingDraft";

const fields = [
  ["destination", "Destination", "text"],
  ["checkIn", "Check-in", "date"],
  ["checkOut", "Checkout", "date"],
  ["adults", "Adults", "number"],
  ["children", "Children", "number"],
  ["infants", "Infants", "number"],
];

function tripSummary(trip) {
  const guests = [
    [trip.adults, "adult", "adults"],
    [trip.children, "child", "children"],
    [trip.infants, "infant", "infants"],
  ].filter(([count]) => count).map(([count, one, many]) => `${count} ${count === 1 ? one : many}`);
  const dates = [trip.checkIn, trip.checkOut].filter(Boolean).map((date) =>
    new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  );
  return [trip.destination, dates.join(" – "), guests.join(", ")].filter(Boolean).join(" · ");
}

export default function BookingAssistant() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has("assistant"));
  const [editing, setEditing] = useState(false);
  const [trip, setTrip] = useState({});
  const [messages, setMessages] = useState([]);
  const [stays, setStays] = useState([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const history = useRef(null);
  const composer = useRef(null);

  useEffect(() => {
    if (!open || editing) return;
    if (history.current) {
      const log = history.current.querySelector('[role="log"]');
      history.current.scrollTop = stays.length ? log.offsetTop + log.offsetHeight - 85 : history.current.scrollHeight;
    }
    if (!busy) composer.current?.focus({ preventScroll: true });
  }, [open, editing, messages, busy, stays]);

  function close() {
    setOpen(false);
    if (new URLSearchParams(location.search).has("assistant")) navigate("/", { replace: true });
  }

  async function search(details, message) {
    setBusy(true);
    setEditing(false);
    setStays([]);
    setMessages((previous) => [...previous, { guest: true, body: message || tripSummary(details) }]);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/booking-assistant/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip: details, message }),
      });
      const result = await response.json();
      if (response.ok) {
        setTrip(result.trip);
        setStays(result.stays);
      }
      setMessages((previous) => [...previous, { body: result.message }]);
    } catch {
      setMessages((previous) => [...previous, { body: "I couldn’t reach StayNest. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (editing) {
      const details = Object.fromEntries(new FormData(event.currentTarget));
      for (const key of ["adults", "children", "infants"]) details[key] = Number(details[key]);
      setTrip(details);
      search(details);
    } else if (text.trim()) {
      search(trip, text.trim());
      setText("");
    }
  }

  return (
    <>
      <div className="pointer-events-none sticky bottom-0 z-40 flex justify-end px-4 pb-5 sm:px-7 sm:pb-7">
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-3.5 font-semibold text-white shadow-lg hover:bg-emerald-900">
          <ChatBubbleLeftRightIcon aria-hidden="true" className="h-6 w-6" /> Booking assistant
        </button>
      </div>
      <Dialog open={open} onClose={close} className="relative z-[70]">
        <div className="fixed inset-0 bg-stone-950/30" aria-hidden="true" />
        <div className="fixed inset-0 flex items-end justify-end p-2 sm:p-6">
          <DialogPanel className="flex h-[min(680px,92dvh)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white text-sm shadow-2xl">
            <header className="flex items-center gap-3 bg-emerald-900 px-5 py-4 text-white">
              <ChatBubbleLeftRightIcon className="h-6 w-6" />
              <DialogTitle className="flex-1 text-lg font-semibold">Booking assistant</DialogTitle>
              <button onClick={close} aria-label="Close assistant" className="rounded-full p-2 hover:bg-white/10">
                <XMarkIcon className="h-5 w-5" />
              </button>
            </header>
            <button onClick={() => setEditing(!editing)} disabled={busy} aria-expanded={editing}
              className="flex items-center gap-2 border-b px-5 py-3 text-left font-medium text-emerald-900">
              <CalendarDaysIcon className="h-5 w-5 shrink-0" />
              <span className="flex-1">{tripSummary(trip) || "Trip details"}</span>
              <span className="underline">{editing ? "Back to chat" : "Edit"}</span>
            </button>
            {editing ? (
              <form onSubmit={submit} className="grid grid-cols-6 gap-3 overflow-y-auto p-5">
                {fields.map(([key, label, type]) => (
                  <label key={key} className={type === "number" ? "col-span-2" : type === "date" ? "col-span-3" : "col-span-6"}>
                    {label}
                    <input name={key} type={type} required maxLength={65}
                      defaultValue={trip[key] ?? (type === "number" ? Number(key === "adults") : "")}
                      min={type === "number" ? Number(key === "adults") : undefined}
                      max={type === "number" ? 100 : undefined}
                      className="mt-1 w-full min-w-0 rounded-lg border border-stone-300 p-2" />
                  </label>
                ))}
                <button className="col-span-6 rounded-xl bg-emerald-800 p-3 font-semibold text-white">Find stays</button>
              </form>
            ) : (
              <>
                <div ref={history} className="relative flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">
                  <p className="mr-6 rounded-2xl rounded-bl-sm border bg-white p-3">
                    Where are you going? Tell me your destination, dates and how many people are travelling.
                  </p>
                  <div role="log" aria-label="Trip conversation" className="space-y-3">
                    {messages.map(({ guest, body }, index) => (
                      <p key={index} className={`w-fit max-w-[90%] break-words rounded-2xl p-3 ${guest
                        ? "ml-auto rounded-br-sm bg-emerald-800 text-white"
                        : "rounded-bl-sm border bg-white"}`}>{body}</p>
                    ))}
                    {busy && <p className="text-stone-600">Checking your trip…</p>}
                  </div>
                  {stays.map((stay) => (
                    <button key={stay._id} className="flex w-full gap-3 rounded-2xl border bg-white p-3 text-left hover:border-emerald-700"
                      onClick={() => {
                        saveAssistantDraft(stay._id, trip);
                        navigate(assistantBookingPath(stay._id));
                      }}>
                      {stay.images?.[0]?.url && <img className="h-24 w-20 rounded-xl object-cover" src={stay.images[0].url} alt="" />}
                      <span className="min-w-0 space-y-1">
                        <strong className="block break-words">{stay.title}</strong>
                        <span className="block text-stone-600">{stay.location.city} · Up to {stay.maxGuests} guests</span>
                        <span className="block">₹{stay.quote.totalPrice.toLocaleString("en-IN")} total · {stay.quote.nights} {stay.quote.nights === 1 ? "night" : "nights"}</span>
                        <span className="block font-semibold text-emerald-800">Review booking →</span>
                      </span>
                    </button>
                  ))}
                </div>
                <form onSubmit={submit} className="border-t p-4">
                  <div className="flex gap-2 rounded-full border border-stone-300 p-1 focus-within:border-emerald-700">
                    <input ref={composer} data-autofocus aria-label="Trip message" value={text}
                      onChange={(event) => setText(event.target.value)} placeholder="Tell me about your trip…"
                      className="min-w-0 flex-1 rounded-full pl-3 focus-visible:outline-none" maxLength={500} autoComplete="off" />
                    <button disabled={busy || !text.trim()} aria-label="Send message"
                      className="rounded-full bg-emerald-800 p-2.5 text-white disabled:opacity-40">
                      <ArrowUpIcon className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-stone-500">AI processes your trip messages. Leave out contact, payment and sign-in details.</p>
                </form>
              </>
            )}
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}
