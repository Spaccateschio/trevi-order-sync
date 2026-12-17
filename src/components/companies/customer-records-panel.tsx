import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { requestCustomerLink } from "@/lib/customer-link.functions";
import { CUSTOMER_LINK_LABELS, CUSTOMER_LINK_EMAIL_LABELS } from "@/lib/customer-link-requests";
import { useCustomerLinkInbox } from "./customer-link-inbox";
import { ChevronDown, Plus, Upload, Columns3, X, MailPlus, Download, Eye, FileSpreadsheet, Link2, Link2Off, Printer, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useIdentity } from "@/hooks/use-identity";
import { linkStatusOf } from "@/lib/relation-link-status";
import { groupColorsByEmail, groupedLinkLabel, groupsByRecord } from "@/lib/customer-link-groups";
import {
  ownerEmailChoice,
  canAssociate,
  canUnlink,
  type LinkGroupColor,
  unlinkableIds,
} from "@/lib/sites-preview";

import { AddressManager } from "@/components/companies/address-manager";
import { CustomerImportDialog } from "@/components/companies/customer-import-dialog";
import {
  AssociateCompaniesDialog,
  GroupColorSwatches,
  groupTintStyle,
  UnlinkCompaniesDialog,
} from "@/components/companies/customer-link-preview-dialogs";
import { supplierColorVar, type SupplierColorCode } from "@/lib/supplier-color";
import { CustomerDestinationsPreview, DestinationCountBadge } from "@/components/companies/customer-destinations-preview";
import { DestinationManager } from "@/components/companies/destination-manager";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CUSTOMER_COLUMNS,
  LOCKED_CUSTOMER_COLUMN,
  customerMatchesQuery,
  loadCustomerColumnWidths,
  moveCustomerColumn,
  loadCustomerColumns,
  saveCustomerColumnWidths,
  saveCustomerColumns,
  sortCustomerRecords,
  type CustomerColumnKey,
} from "@/lib/customer-columns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { DANEA_EXTRA_GROUP_BY_LABEL } from "@/lib/customer-import";
import { sendInvitationEmail } from "@/lib/invitation-email.functions";
import {
  downloadCustomersCsv,
  downloadCustomersExcel,
  printCustomers,
} from "@/lib/customer-export";
import {
  fetchActivePriceLists,
  fetchDaneaArchives,
  listsForArchive,
  fetchDefaultPriceList,
  setCustomerPriceList,
} from "@/lib/price-lists";

/**
 * Anagrafica clienti del venditore: descrive un cliente amministrativo.
 * Non è un account e non dà accesso: resta valida anche se il cliente
 * non si registrerà mai su Trevi Fruit.
 */
export type CustomerRecord = {
  id: string;
  legal_name: string;
  vat_number: string | null;
  vat_normalized: string | null;
  tax_code: string | null;
  email: string | null;
  phone: string | null;
  address_line: string | null;
  postal_code: string | null;
  city: string | null;
  province: string | null;
  internal_reference: string | null;
  notes: string | null;
  status: "attivo" | "disattivato" | "revocato";
  assigned_price_list_number: number | null;
  region: string | null;
  country: string | null;
  sdi_code: string | null;
  sdi_admin_reference: string | null;
  contact_name: string | null;
  fax: string | null;
  pec: string | null;
  discounts: string | null;
  credit_limit: string | null;
  agent: string | null;
  payment_terms: string | null;
  bank: string | null;
  our_bank: string | null;
  danea_extra: Record<string, string> | null;
  archive_id: string | null;
};

type Invitation = {
  id: string;
  customer_record_id: string | null;
  email: string;
  status: "in_attesa" | "accettato" | "annullato" | "annullato_scaduto";
  expires_at: string;
  resend_count: number;
};

const emptyForm = {
  legal_name: "",
  vat_number: "",
  tax_code: "",
  email: "",
  phone: "",
  address_line: "",
  postal_code: "",
  city: "",
  province: "",
  internal_reference: "",
  notes: "",
  contact_name: "",
  fax: "",
  pec: "",
};

type FormState = typeof emptyForm;

function toForm(record: CustomerRecord): FormState {
  return {
    legal_name: record.legal_name,
    vat_number: record.vat_number ?? "",
    tax_code: record.tax_code ?? "",
    email: record.email ?? "",
    phone: record.phone ?? "",
    address_line: record.address_line ?? "",
    postal_code: record.postal_code ?? "",
    city: record.city ?? "",
    province: record.province ?? "",
    internal_reference: record.internal_reference ?? "",
    notes: record.notes ?? "",
    contact_name: record.contact_name ?? "",
    fax: record.fax ?? "",
    pec: record.pec ?? "",
  };
}


export const customerRecordsQueryKey = ["customer-records"] as const;

export function CustomerRecordsPanel({
  companyId,
  isAdmin,
}: {
  companyId: string;
  isAdmin: boolean;
}) {
  const queryClient = useQueryClient();
  const { data: identity } = useIdentity();
  const [editing, setEditing] = useState<CustomerRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [inviteFor, setInviteFor] = useState<CustomerRecord | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteRecipient, setInviteRecipient] = useState<string | null>(null);
  const [inviteExpires, setInviteExpires] = useState<string | null>(null);
  const [invitePriceList, setInvitePriceList] = useState<string>("nessuno");
  const [importOpen, setImportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteFor, setDeleteFor] = useState<CustomerRecord | null>(null);
  const requestsQuery = useCustomerLinkInbox(companyId);
  const sendRequest = useServerFn(requestCustomerLink);
  const requestMutation = useMutation({ mutationFn: sendRequest });
  const [associateEmail, setAssociateEmail] = useState<string | undefined>(undefined);
  const [responseFor, setResponseFor] = useState<string | null>(null);
  const [associateFor, setAssociateFor] = useState<CustomerRecord[] | null>(null);
  const [unlinkFor, setUnlinkFor] = useState<{ records: CustomerRecord[]; selected: number } | null>(null);
  const [deletedOpen, setDeletedOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [visibleColumns, setVisibleColumns] = useState<CustomerColumnKey[]>(() =>
    loadCustomerColumns(),
  );
  const [sort, setSort] = useState<{ key: CustomerColumnKey; asc: boolean }>({
    key: "legal_name",
    asc: true,
  });
  const [columnWidths, setColumnWidths] = useState<Record<CustomerColumnKey, number>>(() =>
    loadCustomerColumnWidths(),
  );
  const [dragColumn, setDragColumn] = useState<CustomerColumnKey | null>(null);
  const [dropTarget, setDropTarget] = useState<CustomerColumnKey | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkResults, setBulkResults] = useState<
    {
      name: string;
      email: string;
      link?: string;
      code?: string | null;
      expiresAt?: string | null;
      error?: string;
    }[]
  >([]);

  // Pannello fisso a destra sui monitor grandi (≥1280 px): la scheda non oscura l'elenco.
  const [panelId, setPanelId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState("anagrafica");
  const [pendingSwitch, setPendingSwitch] = useState<CustomerRecord | null>(null);
  const [pendingNew, setPendingNew] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.innerWidth >= 1280,
  );
  useEffect(() => {
    const update = () => setIsDesktop(window.innerWidth >= 1280);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  /** Dati aziendali stampati sul foglio invito: sola lettura. */
  const companyQuery = useQuery({
    queryKey: ["company-contact", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("legal_name, email, phone")
        .eq("id", companyId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const invitedBy = [identity?.profile?.firstName, identity?.profile?.lastName]
    .filter(Boolean)
    .join(" ");

  function pdfBase() {
    return {
      sellerName: companyQuery.data?.legal_name ?? "La tua azienda",
      sellerEmail: companyQuery.data?.email ?? null,
      sellerPhone: companyQuery.data?.phone ?? null,
      invitedBy: invitedBy || null,
    };
  }

  /** Listini Danea attivi dell'azienda venditrice: unica origine dei prezzi. */
  const priceListsQuery = useQuery({
    queryKey: ["listini-attivi", companyId],
    queryFn: () => fetchActivePriceLists(companyId),
  });

  const defaultPriceListQuery = useQuery({
    queryKey: ["listino-predefinito", companyId],
    queryFn: () => fetchDefaultPriceList(companyId),
  });

  const priceLists = priceListsQuery.data ?? [];

  /** Archivi Danea: mostrano la provenienza del cliente nella scheda. */
  const archivesQuery = useQuery({
    queryKey: ["archivi-danea", companyId],
    queryFn: () => fetchDaneaArchives(companyId),
  });

  async function assignPriceList(record: CustomerRecord, value: string) {
    try {
      await setCustomerPriceList(record.id, value === "nessuno" ? null : Number(value));
      toast.success(
        value === "nessuno"
          ? "Listino rimosso: il cliente vedrà i prezzi su richiesta."
          : "Listino assegnato: il cliente vede subito i prezzi nel catalogo.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Assegnazione non riuscita");
    }
  }

  const recordsQuery = useQuery({
    queryKey: customerRecordsQueryKey,
    queryFn: async (): Promise<CustomerRecord[]> => {
      const { data, error } = await supabase
        .from("customer_records")
        .select(
          "id, legal_name, vat_number, vat_normalized, tax_code, email, phone, address_line, postal_code, city, province, internal_reference, notes, status, assigned_price_list_number, region, country, sdi_code, sdi_admin_reference, contact_name, fax, pec, discounts, credit_limit, agent, payment_terms, bank, our_bank, danea_extra, archive_id",
        )
        .eq("seller_company_id", companyId)
        .order("legal_name");
      if (error) throw error;
      return (data ?? []) as CustomerRecord[];
    },
  });

  const invitationsQuery = useQuery({
    queryKey: ["company-invitations"],
    queryFn: async (): Promise<Invitation[]> => {
      const { data, error } = await supabase
        .from("company_invitations")
        .select("id, customer_record_id, email, status, expires_at, resend_count")
        .eq("seller_company_id", companyId)
        .order("sent_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Invitation[];
    },
  });

  // Gruppi reali di «Associa aziende»: salvati per l'azienda, non cambiano il collegamento del cliente.
  const linkGroupsQuery = useQuery({
    queryKey: ["customer-link-groups", companyId],
    queryFn: async () => {
      const [groups, members] = await Promise.all([
        supabase.from("customer_link_groups").select("id, owner_email, color").eq("seller_company_id", companyId),
        supabase.from("customer_link_group_members").select("customer_record_id, group_id").eq("seller_company_id", companyId),
      ]);
      if (groups.error) throw groups.error;
      if (members.error) throw members.error;
      return groupsByRecord(groups.data ?? [], members.data ?? []);
    },
  });
  const linkGroups = linkGroupsQuery.data ?? {};
  const groupColors = groupColorsByEmail(linkGroups);
  const refreshLinkGroups = () => queryClient.invalidateQueries({ queryKey: ["customer-link-groups", companyId] });

  async function setGroupColor(groupId: string | null, color: LinkGroupColor) {
    if (!groupId) return;
    const { error } = await supabase.rpc("set_customer_link_group_color", { _group_id: groupId, _color: color });
    if (error) toast.error(error.message);
    await refreshLinkGroups();
  }

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: customerRecordsQueryKey }),
      queryClient.invalidateQueries({ queryKey: ["company-invitations"] }),
    ]);
  }

  function openNew() {
    if (editing && panelId && JSON.stringify(form) !== JSON.stringify(toForm(editing))) {
      setPendingSwitch(null);
      setPendingNew(true);
      return;
    }
    activateNew();
  }

  function activateNew() {
    setPanelId(null);
    setPendingSwitch(null);
    setPendingNew(false);
    setEditing(null);
    setForm(emptyForm);
    setDetailTab("anagrafica");
    setFormOpen(true);
  }

  function activatePanel(record: CustomerRecord) {
    setEditing(record);
    setForm(toForm(record));
    setPanelId(record.id);
  }

  function openEdit(record: CustomerRecord) {
    if (isDesktop) {
      // Modifiche non salvate: il cambio cliente chiede conferma, mai scarto silenzioso.
      if (
        editing &&
        panelId &&
        editing.id !== record.id &&
        JSON.stringify(form) !== JSON.stringify(toForm(editing))
      ) {
        setPendingSwitch(record);
        return;
      }
      activatePanel(record);
      return;
    }
    setEditing(record);
    setForm(toForm(record));
    setFormOpen(true);
  }

  function closeDetail() {
    setFormOpen(false);
    setPanelId(null);
  }

  async function save() {
    setBusy(true);
    const { error } = await supabase.rpc("manage_customer_record", {
      _seller_company_id: companyId,
      _action: editing ? "update" : "create",
      ...(editing ? { _customer_record_id: editing.id } : {}),
      _legal_name: form.legal_name,
      _vat_number: form.vat_number,
      _tax_code: form.tax_code,
      _email: form.email,
      _phone: form.phone,
      _address_line: form.address_line,
      _postal_code: form.postal_code,
      _city: form.city,
      _province: form.province,
      _internal_reference: form.internal_reference,
      _notes: form.notes,
      _contact_name: form.contact_name,
      _fax: form.fax,
      _pec: form.pec,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setFormOpen(false);
    // Nel pannello il cliente resta aperto: il bozzo salvato diventa il dato attuale.
    setEditing((prev) => (prev ? { ...prev, ...form } : prev));
    await refresh();
    toast.success(editing ? "Cliente aggiornato." : "Cliente aggiunto all'anagrafica.");
  }

  async function toggleStatus(record: CustomerRecord) {
    const { error } = await supabase.rpc("manage_customer_record", {
      _seller_company_id: companyId,
      _action: record.status === "attivo" ? "deactivate" : "activate",
      _customer_record_id: record.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    toast.success(record.status === "attivo" ? "Cliente disattivato." : "Cliente riattivato.");
  }

  function openInvite(record: CustomerRecord) {
    setInviteFor(record);
    setInviteEmail(record.email ?? "");
    setInviteLink(null);
    setInviteRecipient(record.legal_name);
    setInviteExpires(null);
    // Precompilato: listino già assegnato al cliente, altrimenti predefinito dell'azienda.
    const suggested = record.assigned_price_list_number ?? defaultPriceListQuery.data ?? null;
    setInvitePriceList(suggested === null ? "nessuno" : String(suggested));
  }

  function linkFor(token: string) {
    return `${window.location.origin}/invito/${token}`;
  }

  /** Scadenza e codice dell'invito appena creato o rinnovato: sola lettura. */
  async function fetchInviteMeta(invitationId: string) {
    const { data } = await supabase
      .from("company_invitations")
      .select("expires_at, invite_code")
      .eq("id", invitationId)
      .maybeSingle();
    return { expiresAt: data?.expires_at ?? null, code: data?.invite_code ?? null };
  }

  async function downloadCurrentInvitePdf() {
    if (!inviteLink) return;
    const { downloadInvitePdf } = await import("@/lib/invite-pdf");
    await downloadInvitePdf({
      ...pdfBase(),
      recipientName: inviteRecipient,
      inviteCode,
      inviteLink,
      expiresAt: inviteExpires,
    });
  }

  async function downloadBulkInvitePdf() {
    const usable = bulkResults.filter((result) => result.link);
    if (!usable.length) return;
    const { downloadInvitePdfBatch } = await import("@/lib/invite-pdf");
    await downloadInvitePdfBatch(
      usable.map((result) => ({
        ...pdfBase(),
        recipientName: result.name,
        inviteCode: result.code ?? null,
        inviteLink: result.link!,
        expiresAt: result.expiresAt ?? null,
      })),
    );
  }

  /**
   * L'email è una consegna in più: se non parte, codice e link restano
   * validi e l'invito non viene annullato.
   */
  async function deliverInviteEmail(invitationId: string, token: string) {
    try {
      const result = await sendInvitationEmail({ data: { invitationId, token } });
      if (result.sent) {
        toast.success("Invito inviato per email.");
      } else if (result.reason === "no_email") {
        toast.info("Nessuna email indicata: usa il link o il codice.");
      } else {
        toast.info("Questo indirizzo non riceve più le nostre email: usa il link o il codice.");
      }
    } catch {
      toast.error("Email non inviata: puoi comunque usare il link o il codice.");
    }
  }

  async function sendInvite() {
    if (!inviteFor) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("create_customer_invitation", {
      _customer_record_id: inviteFor.id,
      _email: inviteEmail,
      ...(invitePriceList === "nessuno" ? {} : { _price_list_number: Number(invitePriceList) }),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const row = (data ?? [])[0];
    if (row?.token) setInviteLink(linkFor(row.token));
    setInviteCode(row?.invite_code ?? null);
    setInviteRecipient(inviteFor.legal_name);
    if (row?.invitation_id) {
      const meta = await fetchInviteMeta(row.invitation_id);
      setInviteExpires(meta.expiresAt);
      if (!row?.invite_code) setInviteCode(meta.code);
    }
    if (row?.invitation_id && row?.token) await deliverInviteEmail(row.invitation_id, row.token);
    await refresh();
  }

  async function resend(invitationId: string) {
    const { data, error } = await supabase.rpc("resend_customer_invitation", {
      _invitation_id: invitationId,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    const row = (data ?? [])[0];
    const token = row?.token;
    if (token) {
      const record = records.find(
        (item) =>
          item.id ===
          invitations.find((inv) => inv.id === invitationId)?.customer_record_id,
      );
      setInviteFor(null);
      setInviteRecipient(record?.legal_name ?? null);
      setInviteLink(linkFor(token));
      const meta = await fetchInviteMeta(invitationId);
      setInviteCode(meta.code);
      setInviteExpires(meta.expiresAt);
      await deliverInviteEmail(invitationId, token);
    }
    await refresh();
  }

  async function cancelInvite(invitationId: string) {
    const { error } = await supabase.rpc("cancel_customer_invitation", {
      _invitation_id: invitationId,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    toast.success("Invito annullato.");
  }

  const allRecords = recordsQuery.data ?? [];
  // I clienti eliminati restano in archivio con stato "revocato": nascosti, non cancellati.
  const records = allRecords.filter((record) => record.status !== "revocato");
  const deletedRecords = allRecords.filter((record) => record.status === "revocato");
  const invitations = invitationsQuery.data ?? [];

  /** Eliminazione morbida: il cliente sparisce dall'elenco ma i dati restano. */
  async function softDelete(record: CustomerRecord) {
    const { error } = await supabase.rpc("manage_customer_record_status", {
      _seller_company_id: companyId,
      _customer_record_id: record.id,
      _action: "delete",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(record.id);
      return next;
    });
    setDeleteFor(null);
    await refresh();
    toast.success("Cliente eliminato: puoi recuperarlo da “Clienti eliminati”.");
  }

  async function restoreRecord(record: CustomerRecord) {
    const { error } = await supabase.rpc("manage_customer_record_status", {
      _seller_company_id: companyId,
      _customer_record_id: record.id,
      _action: "restore",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    toast.success("Cliente ripristinato.");
  }


  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Inviti in blocco: un invito per cliente, gli errori non fermano gli altri. */
  async function generateBulkInvites() {
    const chosen = records.filter((record) => selectedIds.has(record.id));
    if (!chosen.length) return;
    setBusy(true);
    setBulkOpen(true);
    const results: {
      name: string;
      email: string;
      link?: string;
      code?: string | null;
      expiresAt?: string | null;
      error?: string;
    }[] = [];
    for (const record of chosen) {
      const email = (record.email ?? "").trim();
      if (!email) {
        results.push({
          name: record.legal_name,
          email: "",
          error: "Manca l’email: aggiungila nella scheda cliente.",
        });
        continue;
      }
      const pending = invitations.find(
        (inv) => inv.customer_record_id === record.id && inv.status === "in_attesa",
      );
      // Se un invito è già in attesa lo rinnoviamo, così l'elenco resta completo.
      const { data, error } = pending
        ? await supabase.rpc("resend_customer_invitation", { _invitation_id: pending.id })
        : await supabase.rpc("create_customer_invitation", {
            _customer_record_id: record.id,
            _email: email,
          });
      if (error) {
        results.push({ name: record.legal_name, email, error: error.message });
        continue;
      }
      const row = (data ?? [])[0];
      const token = row?.token;
      const invitationId = pending ? pending.id : row?.invitation_id;
      if (token && invitationId) {
        // L'email è una consegna in più: un errore non invalida l'invito.
        try {
          await sendInvitationEmail({ data: { invitationId, token } });
        } catch {
          /* il link resta valido e resta nell'elenco copiabile */
        }
      }
      const meta = invitationId ? await fetchInviteMeta(invitationId) : null;
      results.push({
        name: record.legal_name,
        email,
        code: meta?.code ?? null,
        expiresAt: meta?.expiresAt ?? null,
        ...(token ? { link: linkFor(token) } : { error: "Invito non generato." }),
      });
    }
    setBulkResults(results);
    setBusy(false);
    await refresh();
  }

  const bulkText = bulkResults
    .filter((result) => result.link)
    .map((result) => `${result.name}\t${result.email}\t${result.link}`)
    .join("\n");

  // L'ordine in tabella è quello scelto dall'utente trascinando le intestazioni.
  const columns = visibleColumns
    .map((key) => CUSTOMER_COLUMNS.find((column) => column.key === key))
    .filter((column): column is (typeof CUSTOMER_COLUMNS)[number] => Boolean(column));

  const filtered = sortCustomerRecords(
    records.filter((record) => customerMatchesQuery(record, search)),
    sort,
    {
      price_list: priceListText,
      link: (record) => shownLink(record).label,
    },
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((record) => selectedIds.has(record.id));

  const panelRecord = panelId ? (records.find((record) => record.id === panelId) ?? null) : null;

  /** Frecce ↑/↓: si muovono nell'elenco filtrato e ordinato visibile. */
  function navigateRecord(direction: -1 | 1) {
    if (!filtered.length) return;
    const index = filtered.findIndex((record) => record.id === panelId);
    const next =
      filtered[
        index < 0
          ? direction > 0
            ? 0
            : filtered.length - 1
          : Math.min(filtered.length - 1, Math.max(0, index + direction))
      ];
    if (next && next.id !== panelId) openEdit(next);
  }

  function toggleAllFiltered() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filtered.forEach((record) => next.delete(record.id));
      else filtered.forEach((record) => next.add(record.id));
      return next;
    });
  }

  function toggleColumn(key: CustomerColumnKey) {
    setVisibleColumns((prev) => {
      // Aggiunta in coda: l'ordine scelto trascinando non viene stravolto.
      const next = prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key];
      const safe = next.includes(LOCKED_CUSTOMER_COLUMN)
        ? next
        : [...next, LOCKED_CUSTOMER_COLUMN];
      saveCustomerColumns(safe);
      return safe;
    });
  }

  function dropColumn(target: CustomerColumnKey) {
    const source = dragColumn;
    setDragColumn(null);
    setDropTarget(null);
    if (!source || source === target) return;
    setVisibleColumns((prev) => {
      const next = moveCustomerColumn(prev, source, target);
      saveCustomerColumns(next);
      return next;
    });
  }


  function toggleSort(key: CustomerColumnKey) {
    setSort((prev) => (prev.key === key ? { key, asc: !prev.asc } : { key, asc: true }));
  }

  /** Riepilogo di riga usato nella lista compatta su smartphone. */
  function rowInfo(record: CustomerRecord) {
    const pending = invitations.find(
      (inv) => inv.customer_record_id === record.id && inv.status === "in_attesa",
    );
    // Stessa relazione della pagina Collegamenti, qui solo in lettura.
    const relation = (identity?.relations ?? []).find(
      (r) => r.sellerCompanyId === companyId && r.customerRecordId === record.id,
    );
    return { pending, link: linkStatusOf(relation, Boolean(pending)) };
  }

  function requestOf(recordId: string) {
    for (const request of requestsQuery.data ?? []) {
      const company = request.items.find((item) => item.recordId === recordId && item.state !== "annullata");
      if (company) return { request, company };
    }
    return null;
  }

  function shownLink(record: CustomerRecord) {
    const base = baseShownLink(record);
    const found = requestOf(record.id);
    if (!found) return { ...base, hint: null as string | null };
    const state = found.company.state;
    return {
      ...base,
      label: state === "confermata" ? `${base.label} · Confermata` : `${base.linked ? "Collegato · " : ""}${CUSTOMER_LINK_LABELS[state]}`,
      hint: `${CUSTOMER_LINK_LABELS[state]} (${found.request.ownerEmail})${found.company.reason ? ` — ${found.company.reason}` : ""}`,
    };
  }

  function baseShownLink(record: CustomerRecord) {
    const { link } = rowInfo(record);
    const group = linkGroups[record.id];
    return {
      label: groupedLinkLabel(link.label, group?.members.length ?? 0),
      dotClassName: link.dotClassName,
      linked: link.key === "attivo",
      group: group?.members ?? ([] as string[]),
      groupId: group?.id ?? null,
      ownerEmail: group?.ownerEmail ?? null,
      color: group?.color as SupplierColorCode | undefined,
    };
  }

  /** Sfondo tenue del gruppo: stessa tinta per tutti i clienti collegati alla stessa email. */
  function groupRowStyle(record: CustomerRecord): React.CSSProperties | undefined {
    const color = shownLink(record).color;
    return color ? groupTintStyle(color) : undefined;
  }

  /** «Scollega» riguarda il gruppo: vale per i clienti che ne fanno parte, non per il collegamento vero. */
  const isShownLinked = (id: string) => Boolean(linkGroups[id]);
  // Nell'ordine in cui sono stati spuntati: decide l'ordine delle email proposte in «Associa aziende».
  const selectedRecords = [...selectedIds]
    .map((id) => records.find((record) => record.id === id))
    .filter((record): record is CustomerRecord => Boolean(record));
  /** Email con cui il cliente è collegato oggi: quella dell'anteprima, altrimenti quella in anagrafica. */
  const associateItems = (associateFor ?? []).map((record) => {
    const shown = shownLink(record);
    return {
      id: record.id,
      name: record.legal_name,
      linked: shown.linked || Boolean(shown.ownerEmail),
      email: shown.ownerEmail ?? (shown.linked ? (record.email ?? null) : null),
    };
  });
  const associateChoice = ownerEmailChoice(associateItems);
  const selectedCanUnlink = canUnlink(
    selectedRecords.map((record) => record.id),
    isShownLinked,
  );

  /** «Correggi email e reinvia»: riapre la finestra sulle aziende della richiesta non ancora confermate. */
  function openResend(recordId: string) {
    const found = requestOf(recordId);
    if (!found) return;
    const ids = found.request.items.filter((company) => company.state !== "confermata" && company.state !== "annullata").map((company) => company.recordId);
    setAssociateEmail(found.request.ownerEmail);
    setAssociateFor(records.filter((record) => ids.includes(record.id)));
  }

  function openUnlink(chosen: CustomerRecord[]) {
    const ids = unlinkableIds(
      chosen.map((record) => record.id),
      isShownLinked,
    );
    setUnlinkFor({ records: chosen.filter((record) => ids.includes(record.id)), selected: chosen.length });
  }

  function RowActions({ record }: { record: CustomerRecord }) {
    const { pending, link } = rowInfo(record);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={(event) => event.stopPropagation()}
          >
            Azioni
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
          <DropdownMenuItem onSelect={() => openEdit(record)}>Dettagli</DropdownMenuItem>
          {link.key === "attivo" || link.key === "sospeso" ? null : (
            <DropdownMenuItem
              disabled={!isAdmin}
              className="bg-accent/20 font-semibold text-primary"
              onSelect={() => openInvite(record)}
            >
              Invita
            </DropdownMenuItem>

          )}
          {pending ? (
            <>
              <DropdownMenuItem disabled={!isAdmin} onSelect={() => void resend(pending.id)}>
                Reinvia invito
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!isAdmin} onSelect={() => void cancelInvite(pending.id)}>
                Annulla invito
              </DropdownMenuItem>
            </>
          ) : null}
          {isAdmin && linkGroups[record.id] ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => openUnlink([record])}>Togli dal gruppo</DropdownMenuItem>
            </>
          ) : null}
          {isAdmin && requestOf(record.id) ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setResponseFor(record.id)}>Vedi risposta</DropdownMenuItem>
              {requestOf(record.id)!.company.state !== "confermata" ? (
                <DropdownMenuItem onSelect={() => openResend(record.id)}>Correggi email e reinvia</DropdownMenuItem>
              ) : null}
            </>
          ) : null}
          {shownLink(record).color ? (
            <>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5">
                <p className="text-sm">Cambia colore del gruppo</p>
                <div className="mt-1.5">
                  <GroupColorSwatches
                    label="Cambia colore del gruppo"
                    value={shownLink(record).color as LinkGroupColor | undefined}
                    onChange={(code) => void setGroupColor(shownLink(record).groupId, code)}
                  />
                </div>
              </div>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!isAdmin} onSelect={() => void toggleStatus(record)}>
            {record.status === "attivo" ? "Disattiva" : "Riattiva"}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!isAdmin}
            className="text-destructive focus:text-destructive"
            onSelect={() => setDeleteFor(record)}
          >
            Elimina cliente
          </DropdownMenuItem>

        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  function priceListText(record: CustomerRecord) {
    if (record.assigned_price_list_number === null) return "Nessuno · prezzi su richiesta";
    return (
      listsForArchive(priceLists, record.archive_id).find(
        (item) => item.listNumber === record.assigned_price_list_number,
      )?.label ??
      `Listino ${record.assigned_price_list_number}`
    );
  }

  function LinkCell({ record }: { record: CustomerRecord }) {
    const link = shownLink(record);
    if (link.group.length > 1) {
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex max-w-full items-center gap-1.5 rounded text-xs text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`${link.label}: aziende collegate a ${record.legal_name}`}
              onClick={(event) => event.stopPropagation()}
            >
              <span
                aria-hidden
                className={`size-2.5 shrink-0 rounded-full ${link.color ? "" : link.dotClassName}`}
                style={link.color ? { backgroundColor: supplierColorVar(link.color) } : undefined}
              />
              <span className="truncate">{link.label}</span>
              <ChevronDown aria-hidden className="size-3.5 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72" onClick={(event) => event.stopPropagation()}>
            <div className="px-2 pb-1 pt-1.5">
              <p className="text-xs font-medium">Colore del gruppo</p>
              <div className="mt-1.5">
                <GroupColorSwatches
                  label="Colore del gruppo"
                  value={link.color as LinkGroupColor | undefined}
                  onChange={(code) => void setGroupColor(link.groupId, code)}
                />
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
Gruppo di {link.ownerEmail}
            </DropdownMenuLabel>
            {link.group.map((id) => {
              const member = records.find((item) => item.id === id);
              if (!member) return null;
              return (
                <DropdownMenuItem
                  key={id}
                  disabled={!isAdmin}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                  aria-label={`Togli dal gruppo ${member.legal_name}`}
                  onSelect={() => openUnlink([member])}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{member.legal_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">P.IVA {member.vat_number || "—"}</span>
                  </span>
                  <span className="text-xs font-medium text-destructive">Togli</span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
    return (
      <Link
        to="/collegamenti"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        title={link.hint ?? "Stato del collegamento su Trevi Fruit"}
        onClick={(event) => event.stopPropagation()}
      >
        <span aria-hidden className={`size-2 shrink-0 rounded-full ${link.dotClassName}`} />
        <span className="truncate">{link.label}</span>
      </Link>
    );
  }

  function cellContent(column: (typeof CUSTOMER_COLUMNS)[number], record: CustomerRecord) {
    if (column.key === "price_list")
      return <span className="text-muted-foreground">{priceListText(record)}</span>;
    if (column.key === "link") return <LinkCell record={record} />;
    if (column.key === "legal_name")
      return <span className="font-medium">{record.legal_name}</span>;
    return <span className="text-muted-foreground">{column.value(record) || "—"}</span>;
  }

  function exportContext() {
    const chosen = filtered.filter((record) => selectedIds.has(record.id));
    return {
      columns,
      records: chosen,
      priceListLabel: priceListText,
      linkLabel: (record: CustomerRecord) => shownLink(record).label,
    };
  }

  function resizeColumn(event: React.PointerEvent, key: CustomerColumnKey) {
    event.preventDefault();
    event.stopPropagation();
    const table = event.currentTarget.closest("table");
    if (!table) return;
    const startX = event.clientX;
    const startWidth = columnWidths[key];
    const tableWidth = table.getBoundingClientRect().width;
    if (!tableWidth) return;
    const onMove = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / tableWidth) * 100;
      setColumnWidths((current) => ({ ...current, [key]: Math.max(3, startWidth + delta) }));
    };
    const onUp = () => {
      setColumnWidths((current) => {
        saveCustomerColumnWidths(current);
        return current;
      });
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  }

  const visibleWeight = columns.reduce((total, column) => total + columnWidths[column.key], 0);
  const columnPercent = (key: CustomerColumnKey) =>
    `${(columnWidths[key] / Math.max(visibleWeight, 1)) * 100}%`;
  // Testo leggermente più grande su schermi grandi, come la pagina Prodotti (text-xs).
  const densityClass =
    columns.length >= 12 ? "text-[10px]" : columns.length >= 8 ? "text-[11px]" : "text-xs";

  /**
   * Scheda cliente: stesso contenuto nella finestra centrata (schermi piccoli e
   * «Nuovo cliente») e nel pannello fisso a destra (monitor grandi). Il tab aperto
   * resta quello scelto quando si passa da un cliente all'altro.
   */
  const detailForm = (
    <>
      <Tabs value={detailTab} onValueChange={setDetailTab}>
        <TabsList className="flex h-auto w-full flex-wrap">
          <TabsTrigger value="anagrafica">Anagrafica</TabsTrigger>
          <TabsTrigger value="commerciale">Rapporti commerciali</TabsTrigger>
          <TabsTrigger value="varie">Varie</TabsTrigger>
        </TabsList>

        <TabsContent value="anagrafica" className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Codice"
              value={form.internal_reference}
              onChange={(v) => setForm({ ...form, internal_reference: v })}
            />
            <Field
              label="Codice fiscale"
              value={form.tax_code}
              onChange={(v) => setForm({ ...form, tax_code: v })}
            />
            <Field
              label="Partita IVA"
              value={form.vat_number}
              onChange={(v) => setForm({ ...form, vat_number: v })}
            />
            <Field
              label="Denominazione"
              value={form.legal_name}
              onChange={(v) => setForm({ ...form, legal_name: v })}
            />
          </div>

          <Section title="Sede operativa">
            <Field
              label="Indirizzo"
              value={form.address_line}
              onChange={(v) => setForm({ ...form, address_line: v })}
              className="sm:col-span-2"
            />
            <Field
              label="CAP"
              value={form.postal_code}
              onChange={(v) => setForm({ ...form, postal_code: v })}
            />
            <Field
              label="Città"
              value={form.city}
              onChange={(v) => setForm({ ...form, city: v })}
            />
            <Field
              label="Provincia"
              value={form.province}
              onChange={(v) => setForm({ ...form, province: v })}
            />
            <ReadField
              label="Archivio Danea"
              value={
                editing
                  ? (archivesQuery.data ?? []).find((a) => a.id === editing.archive_id)?.name ??
                    "Non assegnato"
                  : null
              }
            />
            <ReadField label="Regione" value={editing?.region} />
            <ReadField label="Nazione" value={editing?.country} />
          </Section>

          <Section title="Fattura elettronica">
            <ReadField label="Recapito (cod. destinatario)" value={editing?.sdi_code} />
            <ReadField label="Rif. amministrativo" value={editing?.sdi_admin_reference} />
          </Section>

          <Section title="Contatti">
            <Field
              label="Referente"
              value={form.contact_name}
              onChange={(v) => setForm({ ...form, contact_name: v })}
            />
            <Field label="Fax" value={form.fax} onChange={(v) => setForm({ ...form, fax: v })} />
            <Field
              label="Telefono"
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
            />
            <Field
              label="e-mail"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />
            <Field label="PEC" value={form.pec} onChange={(v) => setForm({ ...form, pec: v })} />
          </Section>
        </TabsContent>

        <TabsContent value="commerciale" className="mt-4 space-y-4">
          {editing ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <ReadField label="Sconti" value={editing.discounts} />
                <div className="grid gap-1.5">
                  <Label>Listino</Label>
                  <Select
                    value={
                      editing.assigned_price_list_number === null
                        ? "nessuno"
                        : String(editing.assigned_price_list_number)
                    }
                    onValueChange={(value) => void assignPriceList(editing, value)}
                    disabled={!isAdmin}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Listino" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nessuno">Nessuno · prezzi su richiesta</SelectItem>
                      {listsForArchive(priceLists, editing.archive_id).map((item) => (
                        <SelectItem key={item.listNumber} value={String(item.listNumber)}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <ReadField label="Fido" value={editing.credit_limit} />
                <ReadField label="Agente" value={editing.agent} />
                <ReadField label="Pagamento" value={editing.payment_terms} />
                <ReadField label="Coordinate bancarie" value={editing.bank} />
                <ReadField label="Nostra banca" value={editing.our_bank} />
              </div>
              <ExtraFields record={editing} group="commerciale" />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              I dati commerciali arrivano dal gestionale: saranno visibili dopo il primo
              salvataggio o l’importazione da Danea.
            </p>
          )}
        </TabsContent>

        <TabsContent value="varie" className="mt-4 space-y-4">
          {editing ? <ExtraFields record={editing} group="varie" /> : null}
          <div className="grid gap-1.5">
            <Label>Note</Label>
            <Textarea
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </div>
          {editing ? <OtherDaneaData record={editing} /> : null}
        </TabsContent>
      </Tabs>

      {editing ? <CustomerDestinationsPreview customerId={editing.id} /> : null}
      {editing ? (
        <div className="mt-4 border-t border-border pt-4">
          <AddressManager
            owner={{ customerRecordId: editing.id }}
            isAdmin={isAdmin}
            showPartnerVisibility={false}
          />
        </div>
      ) : null}
      {editing ? (
        <div className="mt-4 border-t border-border pt-4">
          <DestinationManager customerRecordId={editing.id} isAdmin={isAdmin} />
        </div>
      ) : null}

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={closeDetail}>
          Chiudi
        </Button>
        <Button disabled={busy || !isAdmin} onClick={save}>
          Salva
        </Button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-w-0 shrink-0 items-center gap-1 sm:justify-between">
        <h2 className="hidden sm:block min-w-0 truncate font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Anagrafica clienti
        </h2>
        <div
          className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain py-1 [&>*]:shrink-0"
          role="region"
          aria-label="Comandi clienti"
          tabIndex={0}
          onWheel={(event) => {
            if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            const bar = event.currentTarget;
            if (bar.scrollWidth <= bar.clientWidth) return;
            bar.scrollLeft += event.deltaY;
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            event.currentTarget.scrollLeft += event.key === "ArrowRight" ? 160 : -160;
          }}
        >
          {/* Anteprima con dati di esempio: unico accesso alla vista del cliente con più aziende e locali. */}
          <Button asChild size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground sm:w-auto sm:px-3">
            <Link to="/amministratore-anteprima" aria-label="Come lo vede il cliente (anteprima)" title="Come lo vede il cliente (anteprima)"><Eye aria-hidden="true" /><span className="hidden sm:inline">Come lo vede il cliente (anteprima)</span></Link>
          </Button>
          <Button size="sm" variant="outline" className="h-8 w-8 p-0 sm:w-auto sm:px-3" aria-label="Importa da Danea" title="Importa da Danea" disabled={!isAdmin} onClick={() => setImportOpen(true)}>
            <Upload /><span className="hidden sm:inline">Importa da Danea</span>
          </Button>
          <Button size="sm" className="h-8 w-8 p-0 sm:w-auto sm:px-3" aria-label="Nuovo cliente" title="Nuovo cliente" disabled={!isAdmin} onClick={openNew}>
            <Plus /><span className="hidden sm:inline">Nuovo cliente</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cerca per nome, P.IVA, città o codice"
          className="h-8 min-w-0 flex-1 sm:max-w-xs text-xs"
          aria-label="Cerca cliente"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="h-8 w-8 p-0 sm:w-auto sm:px-3 text-xs" aria-label="Colonne" title="Colonne">
              <Columns3 /><span className="hidden sm:inline">Colonne</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
            <DropdownMenuLabel>Dati da visualizzare</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {CUSTOMER_COLUMNS.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.key}
                checked={visibleColumns.includes(column.key)}
                disabled={column.key === LOCKED_CUSTOMER_COLUMN}
                onCheckedChange={() => toggleColumn(column.key)}
                onSelect={(event) => event.preventDefault()}
              >
                {column.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <p className="w-full text-[11px] text-muted-foreground sm:ml-auto sm:w-auto">
          {filtered.length} clienti
          {selectedIds.size ? ` · ${selectedIds.size} selezionati` : ""}
        </p>
      </div>

      {requestsQuery.isError ? <p role="alert" className="shrink-0 text-sm text-destructive">Non riesco a leggere le risposte. <Button size="sm" variant="outline" onClick={() => void requestsQuery.refetch()}>Riprova</Button></p> : null}
      {selectedIds.size ? (
        <div className="min-w-0 shrink-0 rounded-lg border border-border bg-muted/40 p-1.5">
          <p className="mb-1 text-[11px]">{selectedIds.size} clienti selezionati</p>
          <div
            className="flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain py-1"
            role="region"
            aria-label="Comandi clienti selezionati"
            tabIndex={0}
            onWheel={(event) => {
              if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
              const bar = event.currentTarget;
              if (bar.scrollWidth <= bar.clientWidth) return;
              bar.scrollLeft += event.deltaY;
            }}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
              event.preventDefault();
              event.currentTarget.scrollLeft += event.key === "ArrowRight" ? 160 : -160;
            }}
          >
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" title="Annulla selezione" aria-label="Annulla selezione"
              onClick={() => setSelectedIds(new Set())}
            >
              <X /><span className="hidden sm:inline">Annulla selezione</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" title="Stampa" aria-label="Stampa"
              onClick={() => {
                try {
                  printCustomers(exportContext());
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Stampa non disponibile");
                }
              }}
            >
              <Printer /> <span className="hidden sm:inline">Stampa</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" title="Salva Excel" aria-label="Salva Excel"
              onClick={() => void downloadCustomersExcel(exportContext())}
            >
              <FileSpreadsheet /> <span className="hidden sm:inline">Salva Excel</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" title="Salva CSV" aria-label="Salva CSV"
              onClick={() => downloadCustomersCsv(exportContext())}
            >
              <Download /> <span className="hidden sm:inline">Salva CSV</span>
            </Button>
            <Button
              size="sm"
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" title="Genera inviti per i selezionati" aria-label="Genera inviti per i selezionati"
              disabled={busy || !isAdmin}
              onClick={generateBulkInvites}
            >
              <MailPlus /><span className="hidden sm:inline">Genera inviti per i selezionati</span>
            </Button>
            {isAdmin && canAssociate(selectedRecords.length) ? (
              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" aria-label="Associa aziende"
                title="Associa aziende"
                onClick={() => {
                  setAssociateEmail(undefined);
                  setAssociateFor(selectedRecords);
                }}
              >
                <Link2 /> <span className="hidden sm:inline">Associa aziende</span>
              </Button>
            ) : null}
            {isAdmin && selectedCanUnlink ? (
              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2 text-xs" aria-label="Scollega aziende"
                title="Scollega aziende dal gruppo"
                onClick={() => openUnlink(selectedRecords)}
              >
                <Link2Off /> <span className="hidden sm:inline">Scollega aziende</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {recordsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Caricamento…</p>
      ) : !records.length ? (
        <p className="text-sm text-muted-foreground">
          Nessun cliente in anagrafica: aggiungi il primo con “Nuovo cliente”.
        </p>
      ) : !filtered.length ? (
        <p className="text-sm text-muted-foreground">Nessun cliente corrisponde alla ricerca.</p>
      ) : (
        <div className={`min-h-0 flex-1 ${isDesktop ? "grid grid-cols-[minmax(0,1fr)_minmax(420px,36%)] gap-3" : "flex flex-col"}`}>
          <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain" role="region" aria-label="Elenco clienti" tabIndex={0}>
          {/* Elenco gestionale: una riga per cliente, testo compatto. */}
          <div
            className="hidden rounded-lg border border-border bg-card outline-none sm:block"
            tabIndex={isDesktop ? -1 : undefined}
            onKeyDown={(event) => {
              if (!isDesktop || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
              if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
              const target = event.target;
              if (!(target instanceof HTMLElement) || (target !== event.currentTarget && target.tagName !== "TR")) return;
              event.preventDefault();
              event.currentTarget.focus({ preventScroll: true });
              navigateRecord(event.key === "ArrowDown" ? 1 : -1);
            }}
          >
            <table className={`w-full table-fixed border-separate border-spacing-0 ${densityClass}`}>
              <colgroup>
                <col className="w-8" />
                {columns.map((column) => (
                  <col key={column.key} style={{ width: columnPercent(column.key) }} />
                ))}
                <col className="w-14" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-muted shadow-sm">
                <tr>
                  <th className="h-8 border-b border-r border-border px-1 text-left">
                    <Checkbox
                      checked={allFilteredSelected}
                      onCheckedChange={toggleAllFiltered}
                      aria-label="Seleziona tutti i clienti filtrati"
                    />
                  </th>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", column.key);
                        setDragColumn(column.key);
                      }}
                      onDragOver={(event) => {
                        if (!dragColumn) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        if (dropTarget !== column.key) setDropTarget(column.key);
                      }}
                      onDragLeave={() => setDropTarget((prev) => (prev === column.key ? null : prev))}
                      onDrop={(event) => {
                        event.preventDefault();
                        dropColumn(column.key);
                      }}
                      onDragEnd={() => {
                        setDragColumn(null);
                        setDropTarget(null);
                      }}
                      className={`relative h-8 min-w-0 cursor-grab select-none border-b border-r border-border px-1 text-left font-medium text-muted-foreground active:cursor-grabbing ${
                        dropTarget === column.key && dragColumn !== column.key
                          ? "bg-accent text-accent-foreground"
                          : ""
                      } ${dragColumn === column.key ? "opacity-60" : ""}`}
                      title={`${column.label} — clicca per ordinare, trascina per spostare`}
                      onClick={() => toggleSort(column.key)}
                    >
                      <span className="block truncate">
                        {column.label}{sort.key === column.key ? (sort.asc ? " ▲" : " ▼") : ""}
                      </span>
                      <span
                        role="separator"
                        aria-label={`Ridimensiona ${column.label}`}
                        aria-orientation="vertical"
                        draggable={false}
                        className="absolute inset-y-0 right-0 z-20 w-1.5 cursor-col-resize touch-none hover:bg-accent"
                        onPointerDown={(event) => resizeColumn(event, column.key)}
                        onDragStart={(event) => event.preventDefault()}
                        onClick={(event) => event.stopPropagation()}
                      />
                    </th>
                  ))}

                  <th className="h-8 border-b border-border px-1 text-right font-medium text-muted-foreground">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((record) => (
                  <tr
                    key={record.id}
                    tabIndex={isDesktop ? (record.id === panelId ? 0 : -1) : undefined}
                    aria-current={record.id === panelId ? "true" : undefined}
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest("button, input, select, textarea, a, [role='checkbox']")) return;
                      if (isDesktop) event.currentTarget.focus({ preventScroll: true });
                      openEdit(record);
                    }}
                    className={`outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${isDesktop ? "cursor-pointer" : ""} ${
                      record.id === panelId ? "bg-accent/30 hover:bg-accent/40" : "odd:bg-muted/20 hover:bg-muted/50"
                    }`}
                    style={groupRowStyle(record)}
                    data-link-group={shownLink(record).color}
                  >
                    <td
                      className={`border-b border-r border-border px-1 py-1 ${
                        shownLink(record).color && (selectedIds.has(record.id) || record.id === panelId)
                          ? "shadow-[inset_3px_0_0_var(--primary)]"
                          : ""
                      }`}
                      onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(record.id)}
                        onCheckedChange={() => toggleSelect(record.id)}
                        aria-label={`Seleziona ${record.legal_name}`}
                      />
                    </td>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className="min-w-0 truncate border-b border-r border-border px-1 py-1"
                        title={
                          column.key === "price_list"
                            ? priceListText(record)
                            : column.key === "link"
                              ? (shownLink(record).hint ?? shownLink(record).label)
                              : column.value(record) || "—"
                        }
                      >
                        {column.key === "legal_name" ? (
                          /* Solo la denominazione apre la scheda: il resto della riga serve a leggere e selezionare. */
                          <span className="block min-w-0">
                            <button
                              type="button"
                              onClick={() => openEdit(record)}
                              aria-label={`Apri i dettagli di ${record.legal_name}`}
                              className="block w-full min-w-0 truncate text-left font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            >
                              {record.legal_name || "—"}
                            </button>
                            <DestinationCountBadge customerId={record.id} compact />
                          </span>
                        ) : (
                          <span className="block truncate">{cellContent(column, record)}</span>
                        )}
                      </td>
                    ))}

                    <td className="border-b border-border px-1 py-1 text-right">
                      <RowActions record={record} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Smartphone: lista compatta con le stesse azioni. */}
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:hidden">
            {filtered.map((record) => (
              <div
                key={record.id}
                className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 p-2 ${shownLink(record).color ? "border-l-4" : ""}`}
                style={
                  shownLink(record).color
                    ? { ...groupRowStyle(record), borderLeftColor: supplierColorVar(shownLink(record).color!) }
                    : undefined
                }
                data-link-group={shownLink(record).color}
                onClick={() => openEdit(record)}
              >
                <Checkbox
                  className="mt-0.5"
                  checked={selectedIds.has(record.id)}
                  onCheckedChange={() => toggleSelect(record.id)}
                  onClick={(event) => event.stopPropagation()}
                  aria-label={`Seleziona ${record.legal_name}`}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{record.legal_name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {[
                      record.internal_reference,
                      [record.city, record.province].filter(Boolean).join(" "),
                      record.vat_number,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Dati essenziali da completare"}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <LinkCell record={record} />
                    <DestinationCountBadge customerId={record.id} />
                  </div>
                </div>
                <RowActions record={record} />
              </div>
            ))}
          </div>
          </div>
          {isDesktop ? (
            <aside aria-label="Scheda cliente" className="min-h-0 overflow-y-auto overscroll-contain">
              {panelRecord ? (
                <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <p className="mb-3 truncate text-sm font-semibold">{panelRecord.legal_name}</p>
                  {detailForm}
                </div>
              ) : (
                <div className="grid min-h-[320px] place-items-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
                  <div className="space-y-2">
                    <SearchX className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
                    <p className="text-sm font-medium">Seleziona un cliente</p>
                    <p className="text-xs text-muted-foreground">
                      Tocca una riga dell'elenco: la scheda si apre qui, a fianco. Con le frecce ↑/↓ passi da un cliente all'altro.
                    </p>
                  </div>
                </div>
              )}
            </aside>
          ) : null}
        </div>
      )}

      {/* Archivio: clienti eliminati, recuperabili con tutti i loro dati. */}
      {deletedRecords.length ? (
        <div className="space-y-2 border-t border-border pt-3">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => setDeletedOpen((prev) => !prev)}
          >
            Clienti eliminati ({deletedRecords.length})
          </Button>
          {deletedOpen ? (
            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
              {deletedRecords.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{record.legal_name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {[record.vat_number, [record.city, record.province].filter(Boolean).join(" ")]
                        .filter(Boolean)
                        .join(" · ") || "Nessun dato aggiuntivo"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 shrink-0 text-xs"
                    disabled={!isAdmin}
                    onClick={() => void restoreRecord(record)}
                  >
                    Ripristina
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <AlertDialog open={Boolean(deleteFor)} onOpenChange={(open) => !open && setDeleteFor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare “{deleteFor?.legal_name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Il cliente verrà nascosto dall’elenco, ma i suoi dati non vengono cancellati: potrai
              recuperarlo in qualsiasi momento dal pulsante “Clienti eliminati” in fondo alla pagina.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteFor && void softDelete(deleteFor)}>
              Elimina cliente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cambio cliente con modifiche non salvate: mai scartarle in silenzio. */}
      <AlertDialog open={Boolean(pendingSwitch) || pendingNew} onOpenChange={(open) => {
        if (!open) {
          setPendingSwitch(null);
          setPendingNew(false);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Modifiche non salvate</AlertDialogTitle>
            <AlertDialogDescription>
              Ci sono modifiche non salvate su “{editing?.legal_name}”. Se apri “
              {pendingNew ? "Nuovo cliente" : pendingSwitch?.legal_name}” le perderai.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continua a modificare</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingNew) activateNew();
                else if (pendingSwitch) activatePanel(pendingSwitch);
                setPendingSwitch(null);
                setPendingNew(false);
              }}
            >
              Scarta e apri
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AssociateCompaniesDialog
        customers={associateFor}
        groupColors={groupColors}
        candidates={associateChoice.candidates}
        needsChoice={associateChoice.needsChoice}
        onClose={() => setAssociateFor(null)}
        initialEmail={associateEmail}
        busy={requestMutation.isPending}
        onConfirm={async (email, color) => {
          const chosen = associateFor ?? [];
          try {
            const result = await requestMutation.mutateAsync({ data: { recordIds: chosen.map((record) => record.id), email, color } });
            await Promise.all([refreshLinkGroups(), queryClient.invalidateQueries({ queryKey: ["customer-link-inbox"] })]);
            setAssociateFor(null);
            setSelectedIds(new Set());
            toast.success("Richiesta salvata: il cliente può rispondere dalla sua Dashboard");
            if (result.emailState !== "inviata") toast.warning(CUSTOMER_LINK_EMAIL_LABELS[result.emailState]);
          } catch (error) { toast.error(error instanceof Error ? error.message : "Non riesco a inviare la richiesta"); }
        }}
      />
      <Dialog open={Boolean(responseFor)} onOpenChange={(open) => { if (!open) setResponseFor(null); }}>
        <DialogContent><DialogHeader><DialogTitle>Risposta del cliente</DialogTitle><DialogDescription>{responseFor ? requestOf(responseFor)?.company.name : ""}</DialogDescription></DialogHeader>
          {responseFor && requestOf(responseFor) ? (() => {
            const found = requestOf(responseFor)!;
            return <div className="space-y-2 text-sm"><p>{CUSTOMER_LINK_LABELS[found.company.state]}</p><p>Destinatario: {found.request.ownerEmail}</p>{found.company.reason ? <p>Motivo: {found.company.reason}</p> : null}<p className="text-muted-foreground">{CUSTOMER_LINK_EMAIL_LABELS[found.request.emailState]}</p></div>;
          })() : <p>Nessuna risposta disponibile.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setResponseFor(null)}>Chiudi</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <UnlinkCompaniesDialog
        customers={unlinkFor?.records ?? null}
        selectedCount={unlinkFor?.selected ?? 0}
        onClose={() => setUnlinkFor(null)}
        onConfirm={async () => {
          const chosen = unlinkFor?.records ?? [];
          const { error } = await supabase.rpc("unlink_customer_link", { _record_ids: chosen.map((record) => record.id) });
          if (error) {
            toast.error(error.message);
            return;
          }
          await Promise.all([refreshLinkGroups(), queryClient.invalidateQueries({ queryKey: ["customer-link-inbox"] })]);
          setUnlinkFor(null);
          toast.success(chosen.length === 1 ? "Azienda tolta dal gruppo" : `${chosen.length} aziende tolte dal gruppo`);
        }}
      />
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Dettagli cliente" : "Nuovo cliente"}</DialogTitle>
            <DialogDescription>
              La scheda cliente è tua e resta valida anche senza un account del cliente. I dati che
              arrivano dal gestionale sono in sola lettura.
            </DialogDescription>
          </DialogHeader>

          {detailForm}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(inviteFor) || Boolean(inviteLink)}
        onOpenChange={(open) => {
          if (!open) {
            setInviteFor(null);
            setInviteLink(null);
            setInviteCode(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invita il cliente su Trevi Fruit</DialogTitle>
            <DialogDescription>
              L’invito collega la tua azienda a quella del cliente. Il collegamento avviene solo
              dopo la sua accettazione e con partita IVA coerente.
            </DialogDescription>
          </DialogHeader>
          {inviteLink ? (
            <div className="space-y-2">
              <p className="text-sm">
                Invia questo indirizzo al cliente: è valido una sola volta e scade automaticamente.
              </p>
              <Input readOnly value={inviteLink} onFocus={(e) => e.currentTarget.select()} />
              {inviteCode ? (
                <p className="text-sm text-muted-foreground">
                  Se il cliente è già su Trevi Fruit può usare il codice{" "}
                  <span className="font-mono tracking-widest text-foreground">{inviteCode}</span>{" "}
                  dalla pagina Collegamenti.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <Label>Email del cliente</Label>
                <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>Listino da assegnare</Label>
                <Select value={invitePriceList} onValueChange={setInvitePriceList}>
                  <SelectTrigger>
                    <SelectValue placeholder="Listino" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nessuno">Nessuno · prezzi su richiesta</SelectItem>
                    {listsForArchive(priceLists, inviteFor?.archive_id ?? null).map((item) => (
                      <SelectItem key={item.listNumber} value={String(item.listNumber)}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            {inviteLink ? (
              <>
                <Button variant="outline" onClick={downloadCurrentInvitePdf}>
                  Scarica PDF
                </Button>
                <Button
                  onClick={() => {
                    setInviteFor(null);
                    setInviteLink(null);
                    setInviteCode(null);
                    setInviteRecipient(null);
                    setInviteExpires(null);
                  }}
                >
                  Ho copiato, chiudi
                </Button>
              </>
            ) : (
              <Button disabled={busy || !isAdmin} onClick={sendInvite}>
                Genera invito
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CustomerImportDialog
        companyId={companyId}
        existing={records.map((record) => ({
          id: record.id,
          legal_name: record.legal_name,
          vat_normalized: record.vat_normalized,
          tax_code: record.tax_code,
          internal_reference: record.internal_reference,
          archive_id: record.archive_id,
        }))}
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={refresh}
      />

      <Dialog
        open={bulkOpen}
        onOpenChange={(value) => {
          setBulkOpen(value);
          if (!value) setBulkResults([]);
        }}
      >
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Inviti per i clienti selezionati</DialogTitle>
            <DialogDescription>
              Copia l’elenco e invia a ciascun cliente il proprio indirizzo: ogni link vale una sola
              volta e scade automaticamente.
            </DialogDescription>
          </DialogHeader>
          {busy ? (
            <p className="text-sm text-muted-foreground">Generazione inviti…</p>
          ) : (
            <div className="space-y-3">
              {bulkText ? (
                <Textarea
                  readOnly
                  rows={Math.min(12, bulkResults.length + 1)}
                  value={bulkText}
                  onFocus={(event) => event.currentTarget.select()}
                />
              ) : null}
              {bulkResults.some((result) => result.error) ? (
                <div className="space-y-1 rounded-lg border border-border p-3">
                  <p className="text-sm font-medium">Inviti non generati</p>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    {bulkResults
                      .filter((result) => result.error)
                      .map((result) => (
                        <li key={`${result.name}-${result.email}`}>
                          {result.name}: {result.error}
                        </li>
                      ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter>
            {bulkResults.some((result) => result.link) ? (
              <Button variant="outline" disabled={busy} onClick={downloadBulkInvitePdf}>
                Scarica PDF ({bulkResults.filter((result) => result.link).length} pagine)
              </Button>
            ) : null}
            <Button
              onClick={() => {
                setBulkOpen(false);
                setBulkResults([]);
              }}
            >
              Chiudi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Gruppo di campi con titolo, come le sezioni della scheda Danea. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-3 text-sm font-medium">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/** Dato che arriva dal gestionale: sola lettura. */
function ReadField({ label, value }: { label: string; value?: string | null | undefined }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-muted-foreground">{label}</Label>
      <p className="min-h-9 truncate rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
        {value?.trim() ? value : "—"}
      </p>
    </div>
  );
}

/** Campi Danea riconosciuti e conservati, divisi per scheda. */
function ExtraFields({
  record,
  group,
}: {
  record: CustomerRecord;
  group: "commerciale" | "varie";
}) {
  const entries = Object.entries(record.danea_extra ?? {}).filter(
    ([label, value]) => value && DANEA_EXTRA_GROUP_BY_LABEL[label] === group,
  );
  if (!entries.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {entries.map(([label, value]) => (
        <ReadField key={label} label={label} value={String(value)} />
      ))}
    </div>
  );
}

/** Colonne del file senza collocazione prevista: conservate e sempre visibili. */
function OtherDaneaData({ record }: { record: CustomerRecord }) {
  const extra = Object.entries(record.danea_extra ?? {}).filter(
    ([label, value]) => value && !DANEA_EXTRA_GROUP_BY_LABEL[label],
  );
  if (!extra.length) return null;
  return (
    <details className="rounded-lg border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">Altri dati (Danea)</summary>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {extra.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="truncate text-sm">{String(value)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}


function Field({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const id = `cr-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div className={`grid gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
