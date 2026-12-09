"""Prove degli avvisi d'ordine SOLO sul database isolato della bozza (127.0.0.1:8001), con dati di esempio.
Percorsi reali: RPC con la sessione di utenti di esempio; scritture del servizio (come Incassi) con la chiave di servizio locale.
Nessuna chiamata esterna, nessuna notifica inviata. Non usare su database reali."""
import json, os, subprocess, sys, uuid, urllib.request, urllib.error

BASE = "http://127.0.0.1:8001"
ENV = dict(l.strip().split("=", 1) for l in open(".env") if "=" in l)
PUB = ENV["SUPABASE_PUBLISHABLE_KEY"].strip('"')
SVC = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
PWD = "demo-home-2026!"
SELLER = "01000000-0000-4000-8000-000000000001"; BUYER = "01000000-0000-4000-8000-000000000002"
REL = "15000000-0000-4000-8000-000000000001"
U = {"admin": ("demo@example.com", "00000000-0000-4000-8000-000000000001", "2b000000-0000-4000-8000-000000000001"),
     "operatore": ("operatore@example.com", "00000000-0000-4000-8000-000000000003", "2b000000-0000-4000-8000-000000000002"),
     "autista": ("autista@example.com", "00000000-0000-4000-8000-000000000004", "2b000000-0000-4000-8000-000000000003"),
     "cliente": ("viktor@example.com", "00000000-0000-4000-8000-000000000002", "2b000000-0000-4000-8000-000000000004")}
NAME = {v[1]: k for k, v in U.items()}
results = []

def http(method, path, token, body=None, key=None, prefer=None):
    h = {"apikey": key or PUB, "Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    if prefer: h["Prefer"] = prefer
    req = urllib.request.Request(BASE + path, method=method, headers=h, data=None if body is None else json.dumps(body).encode())
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t

def svc(method, path, body=None, prefer=None): return http(method, path, SVC, body, key=SVC, prefer=prefer)
def rpc(tok, fn, args): return http("POST", f"/rest/v1/rpc/{fn}", tok, args)
def must(res, what):
    if res[0] >= 300: raise SystemExit(f"PREPARAZIONE FALLITA {what}: {res}")
    return res[1]
def sql(q):
    out = subprocess.run(["psql", "-At", "-v", "ON_ERROR_STOP=1", "-c", q], capture_output=True, text=True)
    if out.returncode: raise SystemExit(f"psql: {out.stderr}")
    return out.stdout.strip()
def rows(q): 
    t = sql(f"select coalesce(json_agg(x),'[]') from ({q}) x"); return json.loads(t)
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("OK   " if cond else "FALLITO ") + name + (f"  [{detail}]" if detail and not cond else ""))

def login(email):
    s, b = http("POST", "/auth/v1/token?grant_type=password", PUB, {"email": email, "password": PWD})
    if s != 200: raise SystemExit(f"accesso {email}: {b}")
    return b["access_token"]

def events(order): return rows(f"select id, event_type, event_key, source, actor_user_id, title, body from push_order_events where order_id='{order}' order by created_at")
def recipients(order, etype):
    r = rows(f"select d.user_id, count(*) n from push_deliveries d join push_order_events e on e.id=d.event_id where e.order_id='{order}' and e.event_type='{etype}' group by d.user_id")
    return sorted((NAME.get(x["user_id"], x["user_id"]), x["n"]) for x in r)
def count(order, etype): return len([e for e in events(order) if e["event_type"] == etype])

RUN = uuid.uuid4().hex[:6]
def new_order(tag, status="bozza", **extra):
    oid = str(uuid.uuid4())
    row = {"id": oid, "company_id": BUYER, "archive_id": "05000000-0000-4000-8000-000000000002", "supplier_record_id": "09000000-0000-4000-8000-000000000011",
           "relation_id": REL, "destination_location_id": "07000000-0000-4000-8000-000000000011", "number": f"ORD-PROVA-{RUN}-{tag}", "status": status, "created_by": U["cliente"][1]}
    row.update(extra); must(svc("POST", "/rest/v1/purchase_orders", row), f"ordine {tag}"); return oid
def send_order(oid): must(svc("PATCH", f"/rest/v1/purchase_orders?id=eq.{oid}", {"status": "inviato", "sent_at": "now()", "seen_by_supplier_at": "now()"}), "invio ordine")
def new_ddt(tag, **extra):
    did = str(uuid.uuid4())
    row = {"id": did, "source": "prova_bozza", "external_id": f"prova-{RUN}-{tag}", "seller_company_id": SELLER, "doc_type": "ddt", "doc_number": f"P{RUN}{tag}", "customer_code": "BAR01", "link_status": "da_controllare"}
    row.update(extra); must(svc("POST", "/rest/v1/supplier_delivery_documents", row), f"ddt {tag}"); return did
def patch_ddt(did, **v): must(svc("PATCH", f"/rest/v1/supplier_delivery_documents?id=eq.{did}", v), "aggiorna ddt")
def prep_event(order, action, actor, member):
    must(svc("POST", "/rest/v1/order_preparations?on_conflict=order_id", {"order_id": order, "company_id": SELLER}, prefer="resolution=ignore-duplicates"), "preparazione")
    must(svc("POST", "/rest/v1/order_preparation_events", {"order_id": order, "company_id": SELLER, "action": action, "actor_user_id": actor, "assigned_member_id": member, "after_data": {}}), f"evento {action}")

# ---------- Dati di esempio (gli stessi di db/seed.sql) ----------
must(svc("POST", "/rest/v1/supplier_records?on_conflict=id", {"id": "09000000-0000-4000-8000-000000000011", "buyer_company_id": BUYER, "archive_id": "05000000-0000-4000-8000-000000000002", "legal_name": "Trevi Fruit Srl", "vat_number": "02847610965", "email": "info@trevifruit.example.com", "city": "Spoleto", "province": "PG"}, prefer="resolution=merge-duplicates"), "fornitore")
must(svc("POST", "/rest/v1/inventory_locations?on_conflict=id", {"id": "07000000-0000-4000-8000-000000000011", "company_id": BUYER, "name": "Dispensa del bar", "code": "DSP1", "is_default": True, "notes": "Frutta e verdura per il banco"}, prefer="resolution=merge-duplicates"), "ubicazione")
must(svc("PATCH", "/rest/v1/customer_records?id=eq.08000000-0000-4000-8000-000000000001", {"internal_reference": "BAR01"}), "codice cliente")
must(svc("PATCH", f"/rest/v1/supplier_customer_relations?id=eq.{REL}", {"status": "attivo", "accepted_at": "now()", "decided_at": "now()", "supplier_record_id": "09000000-0000-4000-8000-000000000011"}), "rapporto")

T = {k: login(v[0]) for k, v in U.items()}
M = {k: v[2] for k, v in U.items()}
ALL = ["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_in_consegna", "ordine_consegnato", "richiesta_modifica"]

print("== 1. Tipi per ruolo")
check("amministratore: sei tipi", rpc(T["admin"], "push_allowed_types", {"_member_id": M["admin"]})[1] == ALL)
check("operatore: inserito + in preparazione", rpc(T["operatore"], "push_allowed_types", {"_member_id": M["operatore"]})[1] == ALL[:2])
check("trasportatore: solo preparato", rpc(T["autista"], "push_allowed_types", {"_member_id": M["autista"]})[1] == ["ordine_preparato"])
must(rpc(T["admin"], "manage_company_collaborator", {"_member_id": M["operatore"], "_action": "set_roles", "_roles": ["operatore", "trasportatore"]}), "ruolo doppio")
check("più ruoli: unione senza doppioni", rpc(T["operatore"], "push_allowed_types", {"_member_id": M["operatore"]})[1] == ALL[:3])
must(rpc(T["admin"], "manage_company_collaborator", {"_member_id": M["operatore"], "_action": "set_roles", "_roles": ["operatore"]}), "togli ruolo doppio")
s, b = rpc(T["cliente"], "push_allowed_types", {"_member_id": M["admin"]})
check("appartenenza di un altro: rifiutata", s >= 400 and "PUSH_FORBIDDEN" in json.dumps(b), f"{s} {b}")
s, b = http("POST", "/rest/v1/rpc/push_settings", PUB, {"_member_id": M["admin"]})
check("senza accesso: rifiutato", s >= 400, f"{s}")

print("== 2. Preferenze e dispositivi")
DEV = {}
for who, devs in {"admin": ["telefono", "computer"], "operatore": ["telefono"], "autista": ["telefono"]}.items():
    for d in devs:
        s, b = rpc(T[who], "register_push_device", {"_member_id": M[who], "_device_id": f"prova-{who}-{d}-0001", "_platform": "ios" if d == "telefono" else "desktop", "_label": f"{d} di prova"})
        if s != 200: raise SystemExit(f"registrazione {who}: {b}")
        DEV[(who, d)] = b
    s, b = rpc(T[who], "manage_push_preferences", {"_member_id": M[who], "_enabled": True, "_switched_off_types": []})
    check(f"{who}: preferenze salvate e accese", s == 200 and b["enabled"] is True and len(b["devices"]) == len(devs), f"{s} {b}")
s, b = rpc(T["autista"], "manage_push_preferences", {"_member_id": M["autista"], "_enabled": True, "_switched_off_types": ["tipo_inventato"]})
check("tipo inesistente: rifiutato", s >= 400 and "PUSH_INVALID_TYPE" in json.dumps(b))

print("== 3. Permessi")
s, b = http("GET", "/rest/v1/push_devices?select=id,user_id,label", T["autista"])
check("ognuno vede solo i propri dispositivi", s == 200 and len(b) == 1 and all(x["user_id"] == U["autista"][1] for x in b), f"{s} {b}")
s, b = http("GET", "/rest/v1/push_devices?select=id,user_id", T["cliente"])
check("un'altra azienda non vede dispositivi", s == 200 and b == [], f"{s} {b}")
s, b = http("GET", "/rest/v1/push_devices?select=fcm_token", T["admin"])
check("il codice del telefono non è leggibile dal browser", s >= 400, f"{s} {b}")
s, b = http("POST", "/rest/v1/push_devices", T["autista"], {"company_id": SELLER, "user_id": U["autista"][1], "device_id": "intruso-0001", "platform": "ios", "label": "x"})
check("nessuna scrittura diretta dei dispositivi", s >= 400, f"{s}")
s, b = http("PATCH", f"/rest/v1/push_user_preferences?user_id=eq.{U['autista'][1]}", T["autista"], {"switched_off_types": []})
check("nessuna scrittura diretta delle preferenze", s >= 400 and sql(f"select switched_off_types from push_user_preferences where user_id='{U['autista'][1]}'") == "{}", f"{s}")
s, b = http("GET", "/rest/v1/push_activation?select=id", T["admin"])
check("punto di attivazione non leggibile dal browser", s >= 400, f"{s} {b}")
s, b = http("GET", "/rest/v1/push_devices?select=id", PUB)
check("senza accesso: dispositivi non leggibili", s >= 400 or b == [], f"{s} {b}")
s, b = http("GET", "/rest/v1/push_order_events?select=id", T["admin"])
check("registro eventi non leggibile dal browser", s >= 400, f"{s} {b}")
s, b = http("POST", "/rest/v1/push_deliveries", T["admin"], {"kind": "prova", "company_id": SELLER, "user_id": U["admin"][1], "device_id": DEV[("admin", "telefono")]})
check("coda non scrivibile dal browser", s >= 400, f"{s}")
s, b = rpc(T["autista"], "revoke_push_device", {"_member_id": M["autista"], "_device": DEV[("admin", "telefono")]})
check("non si scollega il dispositivo di un altro", s >= 400 and "PUSH_FORBIDDEN" in json.dumps(b), f"{s} {b}")
for fn, args in [("claim_push_deliveries", {}), ("finish_push_delivery", {"_delivery_id": str(uuid.uuid4()), "_ok": True}), ("_enqueue_order_push", {"_order_id": str(uuid.uuid4()), "_type": "ordine_inserito", "_source": "x", "_actor": None})]:
    s, b = rpc(T["admin"], fn, args)
    check(f"{fn}: non richiamabile da un utente", s >= 400, f"{s} {b}")

print("== 4. Inserito")
A = new_order("A"); check("bozza: nessun avviso", events(A) == [])
send_order(A)
check("Inserito: un evento", count(A, "ordine_inserito") == 1)
check("Inserito: amministratore (2 dispositivi) e operatore", recipients(A, "ordine_inserito") == [("admin", 2), ("operatore", 1)], str(recipients(A, "ordine_inserito")))
must(svc("PATCH", f"/rest/v1/purchase_orders?id=eq.{A}", {"status": "inviato"}), "reinvio"); check("Inserito: nessun doppione", count(A, "ordine_inserito") == 1)

print("== 5. In preparazione")
s, b = rpc(T["operatore"], "take_order_preparation", {"_order_id": A})
real_take = s == 200 and isinstance(b, dict) and b.get("result") == "taken"
if not real_take: print("   (take reale non riuscito:", s, b, "→ evento scritto dal servizio)"); prep_event(A, "take", U["operatore"][1], M["operatore"])
check("In preparazione: un evento al primo take" + (" (RPC reale)" if real_take else " (evento simulato)"), count(A, "ordine_in_preparazione") == 1)
check("In preparazione: autore escluso → solo amministratore", recipients(A, "ordine_in_preparazione") == [("admin", 2)], str(recipients(A, "ordine_in_preparazione")))
prep_event(A, "assign", U["admin"][1], M["admin"]); check("In preparazione: riassegnazione senza doppione", count(A, "ordine_in_preparazione") == 1)
must(rpc(T["operatore"], "manage_push_preferences", {"_member_id": M["operatore"], "_enabled": True, "_switched_off_types": ["ordine_in_preparazione"]}), "spegni tipo")
B = new_order("B"); send_order(B)
prep_event(B, "assign", U["admin"][1], None); check("assign senza preparatore: nessun avviso", count(B, "ordine_in_preparazione") == 0)
prep_event(B, "assign", U["admin"][1], M["operatore"])
check("tipo spento + autore escluso → nessun destinatario, evento registrato", count(B, "ordine_in_preparazione") == 1 and recipients(B, "ordine_in_preparazione") == [], str(recipients(B, "ordine_in_preparazione")))

print("== 6. Preparato senza doppioni")
prep_event(A, "ready", U["operatore"][1], M["operatore"])
check("Preparato da pulsante: un evento", count(A, "ordine_preparato") == 1)
check("Preparato: trasportatore e amministratore", recipients(A, "ordine_preparato") == [("admin", 2), ("autista", 1)], str(recipients(A, "ordine_preparato")))
DA = new_ddt("A", purchase_order_id=A, buyer_company_id=BUYER, link_status="collegato")
check("pulsante → DDT: ancora un solo Preparato", count(A, "ordine_preparato") == 1 and events(A)[-1]["source"] != "ddt_collegato")
DB_ = new_ddt("B"); patch_ddt(DB_, purchase_order_id=B, buyer_company_id=BUYER, link_status="collegato")
check("Preparato da DDT collegato: un evento", count(B, "ordine_preparato") == 1 and [e for e in events(B) if e["event_type"] == "ordine_preparato"][0]["source"] == "ddt_collegato")
prep_event(B, "ready", U["admin"][1], M["operatore"]); patch_ddt(DB_, doc_number="ritrasmesso")
check("DDT → pulsante e ritrasmissione: ancora uno", count(B, "ordine_preparato") == 1)
C = new_order("C"); send_order(C); new_ddt("C", doc_type="preventivo", purchase_order_id=C, buyer_company_id=BUYER, link_status="collegato")
check("preventivo collegato: nessun Preparato", count(C, "ordine_preparato") == 0)
DE = new_ddt("E", in_carico_at="now()")
E = new_order("E", status="inviato", origin="telefonico_ddt", source_document_id=DE, created_by=U["admin"][1], sent_at="now()")
check("telefonico: Preparato alla creazione, anche con DDT già in carico", count(E, "ordine_preparato") == 1 and count(E, "ordine_inserito") == 0)
check("telefonico: autore (amministratore) escluso → solo trasportatore", recipients(E, "ordine_preparato") == [("autista", 1)], str(recipients(E, "ordine_preparato")))
patch_ddt(DE, purchase_order_id=E, buyer_company_id=BUYER, link_status="collegato", link_reason="ordine_telefonico")
check("telefonico: il collegamento del DDT non raddoppia e non inventa «In consegna»", count(E, "ordine_preparato") == 1 and count(E, "ordine_in_consegna") == 0)
DE2 = new_ddt("E2", in_carico_at="now()")
E2 = new_order("E2", status="inviato", origin="telefonico_ddt", source_document_id=DE2, created_by=U["operatore"][1], sent_at="now()")
check("secondo telefonico: nuovo ordine, nuovo Preparato", count(E2, "ordine_preparato") == 1)

print("== 7. In consegna e Consegnato")
patch_ddt(DA, in_carico_at="now()")
check("presa in carico → In consegna, non Consegnato", count(A, "ordine_in_consegna") == 1 and count(A, "ordine_consegnato") == 0)
check("In consegna: solo amministratore", recipients(A, "ordine_in_consegna") == [("admin", 2)], str(recipients(A, "ordine_in_consegna")))
patch_ddt(DA, in_carico_at="now()"); check("In consegna: nessun doppione", count(A, "ordine_in_consegna") == 1)
patch_ddt(DA, consegna_at="now()"); check("solo orario di consegna: nessun Consegnato", count(A, "ordine_consegnato") == 0)
patch_ddt(DA, consegna_stato="non_consegnato"); check("non consegnato: nessun Consegnato", count(A, "ordine_consegnato") == 0)
patch_ddt(DA, consegna_stato="consegnato")
check("esito consegnato → Consegnato", count(A, "ordine_consegnato") == 1)
check("Consegnato: solo amministratore", recipients(A, "ordine_consegnato") == [("admin", 2)], str(recipients(A, "ordine_consegnato")))
patch_ddt(DA, consegna_stato="consegnato", consegna_at="now()"); check("Consegnato: nessun doppione", count(A, "ordine_consegnato") == 1)
patch_ddt(DB_, in_carico_at="2026-01-01T08:00:00Z", consegna_stato="consegnato", consegna_at="2026-01-01T10:00:00Z")
check("fatti precedenti all'attivazione: nessun avviso retroattivo", count(B, "ordine_in_consegna") == 0 and count(B, "ordine_consegnato") == 0)

print("== 8. Richiesta di modifica")
NOTE = "Nota segreta del cliente 99,50 €"
s, b = rpc(T["cliente"], "request_order_change", {"_order_id": C, "_note": NOTE})
real_req = s == 200
if not real_req: print("   (richiesta reale non riuscita:", s, b, ")"); must(svc("POST", "/rest/v1/purchase_order_change_requests", {"order_id": C, "buyer_company_id": BUYER, "seller_company_id": SELLER, "note": NOTE, "requested_by": U["cliente"][1]}), "richiesta")
ev = [e for e in events(C) if e["event_type"] == "richiesta_modifica"]
check("Richiesta di modifica: un evento" + (" (RPC reale del cliente)" if real_req else " (riga simulata)"), len(ev) == 1)
check("Richiesta: testo senza la nota", ev and "segreta" not in (ev[0]["title"] + ev[0]["body"]).lower() and ev[0]["body"].startswith("Richiesta di modifica ORD-PROVA"), str(ev))
check("Richiesta: solo amministratore", recipients(C, "richiesta_modifica") == [("admin", 2)], str(recipients(C, "richiesta_modifica")))
must(svc("PATCH", f"/rest/v1/purchase_order_change_requests?order_id=eq.{C}", {"status": "rifiutata"}), "chiudi richiesta")
must(svc("POST", "/rest/v1/purchase_order_change_requests", {"order_id": C, "buyer_company_id": BUYER, "seller_company_id": SELLER, "note": NOTE, "requested_by": U["cliente"][1]}), "seconda richiesta")
check("seconda richiesta: secondo avviso distinto", count(C, "richiesta_modifica") == 2)

print("== 9. Testi")
allev = rows(f"select title, body from push_order_events e join purchase_orders o on o.id=e.order_id where o.number like 'ORD-PROVA-{RUN}-%'")
import re
check("titolo = cliente, mai importi né note", all(e["title"] == "Bar Aurora Srl" and not re.search(r"€|\d+,\d{2}", e["title"] + e["body"]) for e in allev) and len(allev) > 8)

print("== 10. Errore forzato negli agganci: l'operazione riesce comunque")
F = new_order("F", status="inviato", sent_at="now()", seen_by_supplier_at="now()")
must(svc("POST", "/rest/v1/order_preparations?on_conflict=order_id", {"order_id": F, "company_id": SELLER}, prefer="resolution=ignore-duplicates"), "preparazione F")
before = len(events(F)); G = str(uuid.uuid4()); DF = str(uuid.uuid4())
FORCED = f"""begin;
set local app.push_force_error='on';
insert into order_preparation_events(order_id, company_id, action, actor_user_id, assigned_member_id, after_data) values ('{F}','{SELLER}','take','{U['operatore'][1]}','{M['operatore']}','{{}}');
insert into order_preparation_events(order_id, company_id, action, actor_user_id, assigned_member_id, after_data) values ('{F}','{SELLER}','ready','{U['operatore'][1]}','{M['operatore']}','{{}}');
insert into supplier_delivery_documents(id, source, external_id, seller_company_id, doc_type, customer_code, purchase_order_id, buyer_company_id, link_status, in_carico_at, consegna_stato, consegna_at)
 values ('{DF}','prova_bozza','prova-{RUN}-F','{SELLER}','ddt','BAR01','{F}','{BUYER}','collegato',now(),'consegnato',now());
insert into purchase_order_change_requests(order_id, buyer_company_id, seller_company_id, note, requested_by) values ('{F}','{BUYER}','{SELLER}','prova','{U['cliente'][1]}');
insert into purchase_orders(id, company_id, archive_id, supplier_record_id, relation_id, destination_location_id, number, status, sent_at, created_by)
 values ('{G}','{BUYER}','05000000-0000-4000-8000-000000000002','09000000-0000-4000-8000-000000000011','{REL}','07000000-0000-4000-8000-000000000011','ORD-PROVA-{RUN}-G','inviato',now(),'{U['cliente'][1]}');
commit;"""
out = subprocess.run(["psql", "-At", "-v", "ON_ERROR_STOP=1"], input=FORCED, capture_output=True, text=True)
check("errore forzato nei quattro agganci: tutte le operazioni salvate senza errori", out.returncode == 0, out.stderr)
saved = rows(f"select (select count(*) from order_preparation_events where order_id='{F}') p, (select count(*) from supplier_delivery_documents where id='{DF}' and consegna_stato='consegnato') d, (select count(*) from purchase_order_change_requests where order_id='{F}') r, (select count(*) from purchase_orders where id='{G}' and status='inviato') o")[0]
check("errore forzato: preparazione, DDT, richiesta e ordine presenti", saved == {"p": 2, "d": 1, "r": 1, "o": 1}, str(saved))
check("errore forzato: nessun evento creato (errore assorbito)", len(events(F)) == before == 1 and events(G) == [], str(events(F)))
CTRL = new_order("K", status="inviato", sent_at="now()")
must(svc("POST", "/rest/v1/order_preparations?on_conflict=order_id", {"order_id": CTRL, "company_id": SELLER}, prefer="resolution=ignore-duplicates"), "preparazione K")
out = subprocess.run(["psql", "-At", "-v", "ON_ERROR_STOP=1", "-c", f"insert into order_preparation_events(order_id, company_id, action, actor_user_id, assigned_member_id, after_data) values ('{CTRL}','{SELLER}','ready','{U['operatore'][1]}','{M['operatore']}','{{}}')"], capture_output=True, text=True)
check("controprova senza errore forzato: stessa scrittura, evento creato", out.returncode == 0 and count(CTRL, "ordine_preparato") == 1, out.stderr)

print("== 11. Coda piena, invio spento, prova e scollegamento")
s, b = svc("POST", "/rest/v1/rpc/claim_push_deliveries", {})
check("invio spento: il servizio non riceve nulla", s == 200 and b == [], f"{s} {b}")
st = rows("select status, count(*) n from push_deliveries group by status")
check("la coda resta in attesa: nessun avviso inviato", all(x["status"] in ("in_coda", "annullato") for x in st) and any(x["status"] == "in_coda" for x in st), str(st))
s, b = rpc(T["autista"], "request_push_test", {"_member_id": M["autista"], "_device": DEV[("autista", "telefono")]})
check("notifica di prova: solo in coda, invio non attivo", s == 200 and b["status"] == "in_coda" and b["sending_active"] is False, f"{s} {b}")
s, b = rpc(T["autista"], "request_push_test", {"_member_id": M["autista"], "_device": DEV[("admin", "telefono")]})
check("prova sul dispositivo di un altro: rifiutata", s >= 400)
s, b = rpc(T["autista"], "revoke_push_device", {"_member_id": M["autista"], "_device": DEV[("autista", "telefono")]})
left = rows(f"select status, count(*) n from push_deliveries where device_id='{DEV[('autista','telefono')]}' group by status")
check("Scollega: dispositivo tolto e avvisi in attesa annullati", s == 200 and all(x["status"] == "annullato" for x in left) and rpc(T["autista"], "push_settings", {"_member_id": M["autista"]})[1]["devices"] == [], str(left))
H = new_order("H"); send_order(H); prep_event(H, "ready", U["operatore"][1], M["operatore"])
check("dopo Scollega: il trasportatore non riceve più", recipients(H, "ordine_preparato") == [("admin", 2)], str(recipients(H, "ordine_preparato")))

bad = [n for n, ok in results if not ok]
print(f"\nTOTALE: {len(results) - len(bad)}/{len(results)} superate"); 
if bad: print("FALLITE:", *bad, sep="\n - "); sys.exit(1)
