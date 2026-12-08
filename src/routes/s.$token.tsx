import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, Copy, Eye, Loader2, MapPinOff, Navigation } from "lucide-react";
import { ClientMap } from "@/components/ClientMap";
import { openSpot, peekSpot } from "@/lib/spots.functions";
import { formatRemaining } from "@/lib/expiry";

const noindex = [
  { name: "robots", content: "noindex, nofollow" },
  { title: "A private spot — Pinpoint" },
  { name: "description", content: "A private, temporary location shared with Pinpoint." },
  { property: "og:title", content: "A private spot — Pinpoint" },
  { property: "og:description", content: "Someone shared a location with you." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
];

export const Route = createFileRoute("/s/$token")({
  head: () => ({ meta: noindex }),
  loader: ({ params }) => peekSpot({ data: { key: params.token } }),
  staleTime: 0,
  component: View,
  errorComponent: ({ error }: ErrorComponentProps) => <Gone detail={error instanceof Error ? error.message : ""} />,
  notFoundComponent: () => <Gone />,
});

type Spot = { lat: number; lng: number; note: string | null; expiresAt: string; oneTime: boolean };

function View() {
  const peek = Route.useLoaderData();
  const open = useServerFn(openSpot);
  const [spot, setSpot] = useState<Spot | null>(null);
  const m = useMutation({
    mutationFn: (key: string) => open({ data: { key } }),
    onSuccess: (s) => setSpot(s ?? null),
  });
  const auto = peek && !peek.oneTime;
  useEffect(() => {
    if (auto) m.mutate(peek.token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (!peek) return <Gone />;
  if (m.isSuccess && !spot) return <Gone />;

  if (!spot) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card p-8 text-center">
          {peek.oneTime ? (
            <>
              <Eye className="h-8 w-8 text-muted-foreground" />
              <h1 className="text-lg font-semibold">One-time spot</h1>
              <p className="text-sm text-muted-foreground">
                This location can be viewed only once. After you reveal it, the link stops working.
              </p>
              <button
                onClick={() => m.mutate(peek.token)}
                disabled={m.isPending}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
              >
                {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Reveal spot
              </button>
            </>
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          )}
        </div>
      </Shell>
    );
  }
  return <SpotView spot={spot} />;
}

function SpotView({ spot }: { spot: Spot }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const ll = `${spot.lat.toFixed(6)},${spot.lng.toFixed(6)}`;
  const links = [
    { label: "Open in Apple Maps", href: `https://maps.apple.com/?daddr=${ll}` },
    { label: "Open in Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${ll}` },
    { label: "Open in Waze", href: `https://waze.com/ul?ll=${ll}&navigate=yes` },
  ];
  return (
    <Shell>
      <section className="overflow-hidden rounded-2xl border bg-card">
        <div className="h-80">
          <ClientMap center={[spot.lat, spot.lng]} zoom={17} marker />
        </div>
      </section>
      {spot.note && (
        <section className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Note</p>
          <p className="mt-1 text-lg font-medium leading-snug">{spot.note}</p>
        </section>
      )}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        {spot.oneTime
          ? "One-time view — this link no longer works. Keep this page open."
          : `Expires in ${formatRemaining(spot.expiresAt, now)}`}
      </p>
      <section className="flex flex-col gap-2">
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-between rounded-xl border bg-card px-4 text-sm font-medium hover:bg-accent"
          >
            {l.label}
            <Navigation className="h-4 w-4 text-muted-foreground" />
          </a>
        ))}
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(`${spot.lat.toFixed(6)}, ${spot.lng.toFixed(6)}`);
            toast.success("Coordinates copied");
          }}
          className="flex h-12 items-center justify-between rounded-xl border bg-card px-4 text-sm font-medium hover:bg-accent"
        >
          <span>
            Copy Coordinates{" "}
            <span className="ml-1 font-mono text-xs text-muted-foreground">
              {spot.lat.toFixed(6)}, {spot.lng.toFixed(6)}
            </span>
          </span>
          <Copy className="h-4 w-4 text-muted-foreground" />
        </button>
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-4 px-4 py-8">
      <Link to="/" className="text-sm font-semibold tracking-tight">
        Pinpoint
      </Link>
      {children}
    </main>
  );
}

function Gone(_: { detail?: string }) {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card p-8 text-center">
        <MapPinOff className="h-8 w-8 text-muted-foreground" />
        <h1 className="text-lg font-semibold">This spot link has expired or does not exist</h1>
        <Link to="/" className="flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          Create a new spot
        </Link>
      </div>
    </Shell>
  );
}
