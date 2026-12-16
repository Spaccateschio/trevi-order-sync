import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";

import { PlatformShell } from "@/components/platform/platform-shell";
import { PlatformPreviewShell } from "@/components/platform/preview/preview-shell";

export const Route = createFileRoute("/piattaforma")({
  component: PlatformLayout,
});

function PlatformLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isHome = pathname.replace(/\/+$/, "") === "/piattaforma";
  return isHome
    ? <PlatformPreviewShell section={null}>{() => <Outlet />}</PlatformPreviewShell>
    : <PlatformShell />;
}
