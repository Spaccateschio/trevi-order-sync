import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

import { AutoCloseIssueDismissButton } from "./auto-close-issue-dismiss";
import { autoCloseIssueReason, autoCloseIssueTitle, type AutoCloseIssue } from "./auto-close-issues";

/** Elenco per il fornitore; unica azione «Segna come controllato» (nasconde solo l'avviso): il DB restituisce le righe solo ai membri dell'azienda fornitrice. */
export function AutoCloseIssuesPanel({ companyId }: { companyId: string }) {
  const query = useQuery({
    queryKey: ["auto-close-issues", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("seller_auto_close_issues");
      if (error) throw new Error(error.message);
      return (data ?? []) as AutoCloseIssue[];
    },
    refetchInterval: 600000,
  });
  const issues = query.data ?? [];
  if (!issues.length) return null;
  return (
    <Card className="border-warning/50">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <TriangleAlert className="size-4 shrink-0 text-warning" />
          Ordini da controllare ({issues.length})
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Consegnati da più di un'ora ma non chiusi in automatico. Nessuna merce è stata caricata. L'avviso sparisce da solo
          quando il cliente registra l'arrivo della merce.
        </p>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {issues.map((issue) => (
            <li key={issue.order_id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <div className="min-w-0 flex-1 basis-56">
                <p className="break-words font-medium">{autoCloseIssueTitle(issue)}</p>
                <p className="break-words text-sm text-muted-foreground">{autoCloseIssueReason(issue)}</p>
                <p className="text-xs text-muted-foreground">
                  Ultimo controllo: {new Date(issue.last_checked_at).toLocaleString("it-IT")}
                </p>
              </div>
              <AutoCloseIssueDismissButton orderId={issue.order_id} label={autoCloseIssueTitle(issue)} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
