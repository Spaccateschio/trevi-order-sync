"""Prove di ddt_order_line_matches (sola lettura; dal passo 3 la usano la proposta a schermo e «Conferma carico»).

Solo dati inventati della bozza: ordini PROVA-DDT-01…10 di «Bar Aurora Srl» (db/seed.sql), mai dati reali.
La funzione è chiamata come utente normale che ha effettuato l'accesso (viktor@example.com), non con SQL privilegiato.
In questa bozza gli ordini di prova sono in stato «bozza» (in una bozza nuova nascono «inviato»): la funzione non guarda lo stato.
Uso: python3 tests/ddt-line-matches.py
"""
import hashlib, json, os, subprocess, sys, urllib.error, urllib.request

BASE = "http://127.0.0.1:8001"
ANON = os.environ["SUPABASE_ANON_KEY"]
PASSWORD = "demo-home-2026!"  # password dei soli utenti di esempio, scritta in db/seed.sql
ORDER = lambda n: f"14000000-0000-4000-8000-0000000002{n:02d}"
results = []


def http(path, body, token=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"apikey": ANON, "Content-Type": "application/json", "Authorization": f"Bearer {token or ANON}"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def sign_in(email):
    status, data = http("/auth/v1/token?grant_type=password", {"email": email, "password": PASSWORD})
    assert status == 200, f"accesso {email}: {status}"
    return data["access_token"]


def match(token, n):
    status, data = http("/rest/v1/rpc/ddt_order_line_matches", {"_order_id": ORDER(n)}, token)
    assert status == 200, f"ordine {n}: {status} {data}"
    return data


def snapshot():
    sql = ("select md5(coalesce(string_agg(to_jsonb(t)::text, '' order by to_jsonb(t)::text), '')) from {} t")
    tables = ["purchase_orders", "purchase_order_items", "supplier_delivery_documents", "goods_receipts", "goods_receipt_items",
              "stock_lots", "inventory_movements", "purchase_deliveries", "purchase_delivery_items", "purchase_order_auto_close_issues", "delivery_auto_close_settings"]
    out = {}
    for t in tables:
        r = subprocess.run(["psql", "-Atc", sql.format("public." + t)], capture_output=True, text=True)
        assert r.returncode == 0, f"lettura {t}: {r.stderr.strip()[:80]}"
        out[t] = r.stdout.strip()
    return out


def check(name, fn):
    try:
        fn(); results.append((name, True, "")); print("OK   ", name)
    except AssertionError as e:
        results.append((name, False, str(e))); print("FALLITA", name, "→", e)


def rows(d):
    return [(l["status"], l["line_position"]) for l in d["lines"]]


def extras(d):
    return [(l["line_position"], l["quantity"]) for l in d["extra_lines"]]


def one_to_one(d):
    used = [l["line_position"] for l in d["lines"] if l["line_position"] is not None] + [l["line_position"] for l in d["extra_lines"]]
    assert len(used) == len(set(used)), f"una riga del documento usata due volte: {used}"


def eq(got, want):
    assert got == want, f"atteso {want}, ottenuto {got}"


buyer = sign_in("viktor@example.com")
before = snapshot()
D = {n: match(buyer, n) for n in range(1, 11)}


def t_baseline():
    d = D[1]; eq(d["document_state"], "un_documento")
    eq(rows(d), [("abbinata", 1), ("differenza", 2), ("eccedenza", 3), ("abbinata", 4), ("mancante", None)])
    eq(extras(d), [(5, 3)]); one_to_one(d)
    eq(d["extra_lines"][0]["reason"], "Articolo non presente nell'ordine")
    eq([l["price"] for l in d["lines"]], [2.8, 1.9, 1.1, 14, None])


def t_same_as_today():
    """Senza codici ripetuti: stesso esito, quantità e prezzo della proposta a schermo di oggi (matchIncassiLines)."""
    d = D[1]
    order_lines = [{"key": l["order_item_id"], "supplierCode": l["supplier_product_code"], "ordered": l["ordered_quantity"], "orderedUnitCode": l["ordered_unit"]} for l in d["lines"]]
    raw = subprocess.run(["psql", "-Atc", f"select lines from supplier_delivery_documents where purchase_order_id='{ORDER(1)}'"], capture_output=True, text=True, check=True).stdout
    docs = [{"id": d["documents"][0]["document_id"], "docNumber": "9001", "docDate": None, "consegnaStato": "consegnato", "lines": json.loads(raw)}]
    here = os.path.dirname(os.path.abspath(__file__))
    r = subprocess.run(["bun", "run", os.path.join(here, "ddt-line-matches-today.ts")], input=json.dumps([order_lines, docs]), capture_output=True, text=True, check=True)
    today = json.loads(r.stdout)
    for l in d["lines"]:
        t = today["byKey"].get(l["order_item_id"])
        eq((l["status"], l["quantity"], l["price"]), (t["status"], t["qty"], t["price"]) if t else ("mancante", None, None))
    eq([x["code"] for x in today["unmatched"]], [x["code"] for x in d["extra_lines"]])


def t_dup_ddt():
    d = D[2]; eq(rows(d), [("abbinata", 2)]); eq(extras(d), [(1, 4)]); one_to_one(d)
    eq(d["extra_lines"][0]["reason"], "Riga in più nel documento: stesso codice di una riga già abbinata")
    eq(d["lines"][0]["quantity"], 10)  # mai sommata: 10, non 14


def t_dup_order():
    d = D[3]; eq(rows(d), [("mancante", None), ("abbinata", 1)]); eq(extras(d), []); one_to_one(d)


def t_dup_both():
    d = D[4]; eq(rows(d), [("abbinata", 3), ("abbinata", 1), ("eccedenza", 2)]); eq(extras(d), [(4, 2)]); one_to_one(d)
    assert all(l["repeated_code"] for l in d["lines"])


def t_excess():
    d = D[5]; eq(rows(d), [("eccedenza", 1), ("differenza", 2), ("da_controllare", 3)])
    eq([l["reason"] for l in d["lines"]], ["Quantità superiore all'ordinato", "Quantità superiore all'ordinato", "Pezzi con decimali"])


def t_pieces_kg():
    # Regola flessibile (passo 3): anche con codice ripetuto, pezzi ordinati e kg ricevuti restano «abbinata» per posizione.
    d = D[6]; eq(rows(d), [("abbinata", 1), ("da_controllare", 2), ("abbinata", 3), ("abbinata", 4)])
    eq((d["lines"][0]["quantity"], d["lines"][0]["unit"], d["lines"][0]["quantity_basis"]), (1.8, "kg", "magazzino"))
    eq(d["lines"][1]["reason"], "U.M. del documento (ct) non riconducibile al magazzino (kg)")
    eq([(l["quantity"], l["quantity_basis"], l["repeated_code"]) for l in d["lines"][2:]], [(7.2, "magazzino", True), (3.9, "magazzino", True)]); one_to_one(d)


def t_extra_loadable():
    """Righe in più: mai sommate; caricabili a parte solo con stesso codice di una riga d'ordine e stessa U.M. di magazzino."""
    x = D[2]["extra_lines"][0]; eq((x["loadable"], x["already_loaded"], x["not_loadable_reason"], x["unit_normalized"]), (True, False, None, "kg"))
    eq(x["same_code_order_item_id"], D[2]["lines"][0]["order_item_id"])
    x = D[1]["extra_lines"][0]; eq((x["loadable"], x["not_loadable_reason"]), (False, "Articolo non ordinato: non si può caricare da qui"))
    x = D[8]["extra_lines"][0]; eq((x["loadable"], x["not_loadable_reason"]), (False, "Riga senza codice articolo: non si può caricare da qui"))
    x = D[4]["extra_lines"][0]; eq((x["loadable"], x["quantity"]), (True, 2))


def t_no_position_block():
    """Nessuna riga resta «da controllare» solo perché il codice è ripetuto."""
    for n in range(1, 11):
        for l in D[n]["lines"]:
            assert "posizione" not in (l["reason"] or ""), f"ordine {n}: {l['reason']}"


def t_negative():
    """Prova negativa voluta: un esito sbagliato (righe sommate: 14 invece di 10) deve essere segnalato."""
    try:
        eq(D[2]["lines"][0]["quantity"], 14)
    except AssertionError:
        return
    raise AssertionError("un esito sbagliato non è stato segnalato")


def t_many_docs():
    d = D[7]; eq(d["document_state"], "piu_documenti"); eq(len(d["documents"]), 2)
    eq(rows(d), [("da_controllare", None)]); eq(extras(d), [])


def t_needs_review():
    d = D[8]; eq(rows(d), [("da_controllare", 1), ("da_controllare", 2), ("mancante", None)]); eq(extras(d), [(3, 1)])
    eq(d["extra_lines"][0]["reason"], "Riga del documento senza codice articolo")


def t_invalid_and_none():
    eq((D[9]["document_state"], rows(D[9])), ("documento_non_valido", [("da_controllare", None)]))
    eq((D[10]["document_state"], rows(D[10])), ("nessun_documento", [("mancante", None)]))


def t_access():
    seller = sign_in("demo@example.com")  # appartiene al fornitore, non all'azienda che ha ordinato
    s1, b1 = http("/rest/v1/rpc/ddt_order_line_matches", {"_order_id": ORDER(1)}, seller)
    assert s1 >= 400 and "Accesso non consentito" in json.dumps(b1, ensure_ascii=False), f"fornitore: {s1} {b1}"
    s2, _ = http("/rest/v1/rpc/ddt_order_line_matches", {"_order_id": ORDER(1)})
    assert s2 >= 400, f"senza accesso: {s2}"


def t_read_only():
    eq(snapshot(), before)
    r = subprocess.run(["psql", "-Atc", "select count(*) from delivery_auto_close_settings where activated_at is not null"], capture_output=True, text=True, check=True)
    eq(r.stdout.strip(), "0")


for name, fn in [
    ("Senza codici ripetuti: abbinata, differenza, kg in più, mancante, riga in più", t_baseline),
    ("Senza codici ripetuti: stesso risultato della proposta di oggi", t_same_as_today),
    ("Codice ripetuto solo nel documento: riga in più, mai sommata", t_dup_ddt),
    ("Codice ripetuto solo nell'ordine: una abbinata, l'altra mancante", t_dup_order),
    ("Codice ripetuto in entrambi: prima quantità uguali, poi in ordine di comparsa", t_dup_both),
    ("Quantità in più: kg = eccedenza, pezzi = differenza, pezzi con decimali da controllare", t_excess),
    ("Pezzi ordinati e kg ricevuti, anche con codice ripetuto: abbinata, quantità di magazzino dal documento", t_pieces_kg),
    ("Righe in più: quando si possono caricare a parte", t_extra_loadable),
    ("Codice ripetuto: mai più fermo per l'abbinamento per posizione", t_no_position_block),
    ("Prova negativa voluta: un esito sbagliato viene segnalato", t_negative),
    ("Più documenti sullo stesso ordine: tutto a una persona", t_many_docs),
    ("Righe che Incassi segna da controllare, righe senza codice", t_needs_review),
    ("Documento non collegato e nessun documento", t_invalid_and_none),
    ("Accesso: solo chi appartiene all'azienda che ha ordinato", t_access),
    ("Sola lettura: nessuna tabella cambiata, chiusura automatica spenta", t_read_only),
]:
    check(name, fn)

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)} prove superate su {len(results)}")
sys.exit(1 if failed else 0)
