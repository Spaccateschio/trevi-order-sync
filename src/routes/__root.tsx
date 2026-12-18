import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { AppUpdateBanner } from "@/components/app-update-banner";
import { ConsentBanner } from "@/components/consent/consent-banner";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { accessLinkKind } from "@/lib/access-link";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { getPlatformUsagePage, type PlatformUsagePageKey } from "../lib/platform-usage";
import { trackPlatformUsageEvent } from "../lib/platform-usage-tracking";

// ===== Auto-reload once on stale chunk load failures =====
// After a new deployment the open browser tab may request an old JS chunk that
// no longer exists ("Failed to fetch dynamically imported module"), showing a
// blank screen. Reload the page once, with a guard against reload loops.
const CHUNK_RELOAD_FLAG = "trevi-chunk-reload-attempt";

function isChunkLoadError(message: string): boolean {
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|vite:preloadError/i.test(
    message,
  );
}

function reloadOnceForChunkError(): boolean {
  if (typeof window === "undefined" || !isBrowserReloadSafe()) return false;
  try {
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_FLAG) || 0);
    if (Date.now() - last < 30_000) return false;
    window.sessionStorage.setItem(CHUNK_RELOAD_FLAG, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

function isBrowserReloadSafe(): boolean {
  try {
    // Skip while the document is still loading (initial boot), and inside
    // iframes used for printing.
    if (window.self !== window.top) return false;
    return true;
  } catch {
    return false;
  }
}

if (typeof window !== "undefined") {
  window.addEventListener(
    "error",
    (event) => {
      const message =
        (event.target instanceof HTMLScriptElement && `failed to fetch dynamically imported module: ${event.target.src}`) ||
        (event instanceof ErrorEvent && event.message) ||
        "";
      if (message && isChunkLoadError(message)) {
        event.preventDefault();
        reloadOnceForChunkError();
      }
    },
    true,
  );
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason ?? "");
    if (isChunkLoadError(message)) {
      event.preventDefault();
      reloadOnceForChunkError();
    }
  });
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadOnceForChunkError();
  });
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Pagina non trovata</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La pagina che cerchi non esiste o è stata spostata.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Torna alla home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // A stale chunk after a deployment lands here as a router-level error too:
    // reload once instead of leaving a broken page on screen.
    if (error instanceof Error && isChunkLoadError(error.message)) {
      reloadOnceForChunkError();
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Questa pagina non si è caricata
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Qualcosa è andato storto. Puoi riprovare o tornare alla home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Riprova
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Torna alla home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Area piattaforma: icona e nome propri, così sul telefono si installa come app separata.
  head: ({ matches }) => { const admin = matches.some((m) => m.pathname.startsWith("/piattaforma")); return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Suitefficio" },
      {
        name: "description",
        content:
          "Suitefficio: ordini, preparazione e consegne in un'unica app.",
      },
      { property: "og:title", content: "Suitefficio" },
      {
        property: "og:description",
        content:
          "Suitefficio: ordini, preparazione e consegne in un'unica app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // App installabile: solo dichiarazioni, nessun service worker né cache.
      { name: "theme-color", content: "#131e37" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: admin ? "Amministrazione" : "Suitefficio" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Outfit:wght@500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: admin ? "/manifest-admin.webmanifest" : "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: admin ? "/apple-touch-icon-admin.png" : "/apple-touch-icon.png" },
    ],
  }; },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    let activePage: PlatformUsagePageKey | null = null;
    let activeSince = performance.now();
    let navigationStarted: number | null = null;
    let lastViewPath = "";
    let lastViewAt = 0;

    const sendEngagement = () => {
      if (!activePage) return;
      const elapsed = Math.round(performance.now() - activeSince);
      if (elapsed >= 250) trackPlatformUsageEvent("page_engagement", activePage, { metricValue: elapsed });
      activeSince = performance.now();
    };

    const registerPage = (pathname: string, loadMs: number | null) => {
      const now = performance.now();
      if (pathname === lastViewPath && now - lastViewAt < 500) return;
      lastViewPath = pathname;
      lastViewAt = now;
      const page = getPlatformUsagePage(pathname);
      activePage = page?.key ?? null;
      activeSince = now;
      if (!page) return;
      trackPlatformUsageEvent("page_view", page.key);
      if (loadMs !== null && loadMs >= 0) {
        trackPlatformUsageEvent("page_load", page.key, { metricValue: Math.round(loadMs) });
      }
    };

    registerPage(window.location.pathname, performance.now());

    const unsubscribeBefore = router.subscribe("onBeforeNavigate", (event) => {
      if (!event.pathChanged) return;
      sendEngagement();
      activePage = null;
      navigationStarted = performance.now();
    });
    const unsubscribeResolved = router.subscribe("onResolved", (event) => {
      if (!event.pathChanged) return;
      const started = navigationStarted;
      navigationStarted = null;
      registerPage(
        event.toLocation.pathname,
        started === null ? null : performance.now() - started,
      );
    });

    return () => {
      unsubscribeBefore();
      unsubscribeResolved();
      sendEngagement();
    };
  }, [router]);

  useEffect(() => {
    // A successful render clears the once-only reload guard, so a future
    // stale-chunk failure can still trigger exactly one reload.
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_FLAG);
    } catch {
      // storage unavailable: guard disabled, ignore
    }
    // Un link di recupero può atterrare su qualunque pagina: lo portiamo sempre a «Scegli la tua password».
    const toPasswordPage = (hash?: string) => {
      if (window.location.pathname === "/reset-password") return;
      void router.navigate({ to: "/reset-password", replace: true, ...(hash ? { hash } : {}) });
    };
    const landedHash = window.location.hash.replace(/^#/, "");
    if (accessLinkKind(landedHash, window.location.search)) toPasswordPage(landedHash || "error=access_denied");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") toPasswordPage();
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <AppUpdateBanner />
      <ConsentBanner />
      <Toaster />
    </QueryClientProvider>
  );
}
