import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Copy, Crosshair, KeyRound, Loader2, MapPin, Search, Share2 } from "lucide-react";
import { ClientMap } from "@/components/ClientMap";
import { createSpot } from "@/lib/spots.functions";
import { formatRemaining } from "@/lib/expiry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pinpoint — Share a spot privately" },
      { name: "description", content: "Drop a pin, get a private link that expires. No accounts, no tracking." },
      { property: "og:title", content: "Pinpoint — Share a spot privately" },
      { property: "og:description", content: "Drop a pin, get a private link that expires. No accounts, no tracking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const MODES = [
  { id: "1h", label: "1 Hour" },
  { id: "6h", label: "6 Hours" },
  { id: "24h", label: "24 Hours" },
  { id: "once", label: "One-time view" },
] as const;
type Mode = (typeof MODES)[number]["id"];

type Created = { token: string; code: string; expiresAt: string; oneTime: boolean };

function Home() {
  const map = useRef<LMap | null>(null);
  const [pos, setPos] = useState<[number, number]>([48.8584, 2.2945]);
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<Mode>("1h");
  const [created, setCreated] = useState<Created | null>(null);
  const create = useServerFn(createSpot);
  const m = useMutation({
    mutationFn: () => create({ data: { lat: pos[0], lng: pos[1], mode, ...(note.trim() ? { note: note.trim() } : {}) } }),
    onSuccess: (r) => {
      setCreated(r);
      setTimeout(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }), 50);
    },
    onError: () => toast.error("Couldn't create the link. Please try again."),
  });

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-5 px-4 py-8">
      <header className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
          <MapPin className="h-4 w-4" />
        </span>
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Pinpoint</h1>
          <p className="text-xs text-muted-foreground">Private spots that disappear. No accounts, no tracking.</p>
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl border bg-card">
        <SearchBar onPick={(lat, lng) => map.current?.setView([lat, lng], 17)} />
        <div className="relative h-80">
          <ClientMap
            center={pos}
            zoom={15}
            onMove={(lat, lng) => setPos([lat, lng])}
            mapRef={(mm) => (map.current = mm)}
          />
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
            <div className="spot-pin" />
          </div>
          <LocateButton onLocate={(lat, lng) => map.current?.setView([lat, lng], 17)} />
        </div>
        <p className="border-t px-4 py-2.5 font-mono text-xs text-muted-foreground">
          {pos[0].toFixed(6)}, {pos[1].toFixed(6)}
        </p>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Note</span>
          <input
            value={note}
            maxLength={140}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional landmark note (e.g., 'Red bench by the north entrance')"
            className="h-11 rounded-xl border bg-background px-3 text-sm outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <span className="self-end text-xs text-muted-foreground">{note.length}/140</span>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Expires after</span>
          <div role="radiogroup" aria-label="Expiration" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
            {MODES.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={mode === o.id}
                onClick={() => setMode(o.id)}
                className={cn(
                  "rounded-lg px-1 py-2 text-xs font-medium transition-colors",
                  mode === o.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          {mode === "once" && (
            <span className="text-xs text-muted-foreground">Deleted after the first view, or after 24 hours.</span>
          )}
        </div>
        <button
          onClick={() => m.mutate()}
          disabled={m.isPending}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Create Private Spot Link
        </button>
      </section>

      {created && <ResultCard r={created} />}

      <CodeEntry />

      <footer className="pt-2 text-center text-xs text-muted-foreground">
        We store only the pin, your note and the expiry. No cookies, no analytics.
      </footer>
    </main>
  );
}

function SearchBar({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ display_name: string; lat: string; lon: string }[]>([]);
  const [busy, setBusy] = useState(false);
  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
      );
      const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
      setResults(data);
      if (!data.length) toast("No places found");
    } catch {
      toast.error("Search is unavailable right now");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="relative border-b">
      <form onSubmit={run} className="flex items-center gap-2 px-3">
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : <Search className="h-4 w-4 text-muted-foreground" />}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search address or place"
          aria-label="Search address or place"
          className="h-12 w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
        />
      </form>
      {results.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-[1000] border-b bg-popover shadow-lg">
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                className="w-full truncate px-4 py-3 text-left text-sm hover:bg-accent"
                onClick={() => {
                  onPick(Number(r.lat), Number(r.lon));
                  setResults([]);
                }}
              >
                {r.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LocateButton({ onLocate }: { onLocate: (lat: number, lng: number) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      onClick={() => {
        if (!navigator.geolocation) {
          toast.error("Location isn't available on this device");
          return;
        }
        setBusy(true);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            setBusy(false);
            onLocate(p.coords.latitude, p.coords.longitude);
          },
          () => {
            setBusy(false);
            toast.error("Couldn't get your location");
          },
          { enableHighAccuracy: true, timeout: 10000 },
        );
      }}
      className="absolute left-3 top-3 z-[500] flex items-center gap-1.5 rounded-full border bg-background/95 px-3 py-2 text-xs font-medium shadow-sm backdrop-blur"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
      Use my current location
    </button>
  );
}

function ResultCard({ r }: { r: Created }) {
  const url = typeof window !== "undefined" ? `${window.location.origin}/s/${r.token}` : `/s/${r.token}`;
  const copy = async (text: string, msg: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(msg);
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "A spot for you", url });
        return;
      } catch {
        return;
      }
    }
    await copy(url, "Link copied");
  };
  const exp = new Date(r.expiresAt);
  return (
    <section id="result" className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Your private spot link</h2>
        <span className="font-mono text-lg font-semibold tracking-[0.2em]">{r.code}</span>
      </div>
      <div className="truncate rounded-xl bg-muted px-3 py-3 font-mono text-xs">{url}</div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => copy(url, "Link copied")} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground">
          <Copy className="h-4 w-4" /> Copy Link
        </button>
        <button onClick={share} className="flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium hover:bg-accent">
          <Share2 className="h-4 w-4" /> Share
        </button>
      </div>
      <div className="mx-auto rounded-xl bg-white p-3">
        <QRCodeSVG value={url} size={168} />
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {r.oneTime ? "Works for one view only, " : ""}
        Expires {exp.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })} (in {formatRemaining(r.expiresAt)})
      </p>
    </section>
  );
}

function CodeEntry() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const c = code.trim().toUpperCase();
        if (c.length === 6) void navigate({ to: "/s/$token", params: { token: c } });
      }}
      className="flex items-center gap-2 rounded-2xl border border-dashed px-3"
    >
      <KeyRound className="h-4 w-4 text-muted-foreground" />
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, "").slice(0, 6))}
        placeholder="Have a spot code?"
        aria-label="Spot code"
        className="h-12 w-full bg-transparent font-mono text-sm uppercase tracking-widest outline-hidden placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground"
      />
      <button disabled={code.length !== 6} className="rounded-lg px-3 py-1.5 text-sm font-medium disabled:text-muted-foreground">
        Open
      </button>
    </form>
  );
}
