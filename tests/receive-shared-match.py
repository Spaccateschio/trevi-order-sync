"""Prove di «Conferma carico» (receive_purchase_order) con l'abbinamento condiviso ddt_order_line_matches (passo 3).

Solo dati inventati della bozza: ogni esecuzione crea ordini nuovi «PROVA-CAR-…» di «Bar Aurora Srl» su un prodotto di prova,
mai dati reali. Il carico è chiamato dal percorso vero: utente normale che ha effettuato l'accesso (viktor@example.com).
I carichi riusciti restano nella sola bozza (ordini e prodotto di prova).

Uso:
  python3 tests/receive-shared-match.py --save /tmp/prima.json      # fotografia dei risultati
  python3 tests/receive-shared-match.py --compare /tmp/prima.json   # confronto con la fotografia + esiti attesi
  python3 tests/receive-shared-match.py                             # solo esiti attesi
"""
import json, os, subprocess, sys, urllib.error, urllib.request, uuid
from pathlib import Path

BASE = "http://127.0.0.1:8001"
ANON = os.environ["SUPABASE_ANON_KEY"]
PASSWORD = "demo-home-2026!"  # password dei soli utenti di esempio, scritta in db/seed.sql
BUYER, SELLER = "01000000-0000-4000-8000-000000000002", "01000000-0000-4000-8000-000000000001"
ARCHIVE, SUPPLIER, RELATION, LOCATION = ("05000000-0000-4000-8000-000000000002", "09000000-0000-4000-8000-000000000011",
                                         "15000000-0000-4000-8000-000000000001", "07000000-0000-4000-8000-000000000011")
PRODUCT = "10000000-0000-4000-8000-0000000009c1"
TAG = uuid.uuid4().hex[:8]


def http(path, body, token=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"apikey": ANON, "Content-Type": "application/json", "Authorization": f"Bearer {token or ANON}"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def psql(sql):
    # All example rows live in db/seed.sql and replay in future drafts. Apply only
    # this newly appended block, in one transaction, to avoid replaying auth rows.
    seed = Path(__file__).resolve().parents[1] / "db/seed.sql"
    original = None
    if "insert into " in sql.lower():
        block = sql.replace("begin;", "").replace("commit;", "").strip()
        if not block.endswith(";"):
            block += ";"
        original = seed.read_text()
        replay = block
        for code, unit_id in globals().get("UNITS", {}).items():
            replay = replay.replace("'" + unit_id + "'", "(SELECT id FROM units_of_measure WHERE company_id='" + BUYER + "' AND code='" + code.replace("'", "''") + "' LIMIT 1)")
        seed.write_text(original + "\n-- Isolated receipt test example rows\n" + replay + "\n")
        r = subprocess.run(["psql", "-v", "ON_ERROR_STOP=1", "-1", "-At"], input=block, capture_output=True, text=True)
        if r.returncode:
            seed.write_text(original)
            raise RuntimeError(r.stderr.strip())
        return r.stdout.strip()
    r = subprocess.run(["psql", "-v", "ON_ERROR_STOP=1", "-Atc", sql], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr.strip())
    return r.stdout.strip()


def rows(sql):
    out = psql(f"select coalesce(json_agg(t), '[]') from ({sql}) t")
    return json.loads(out)


UNITS = {r["code"]: r["id"] for r in rows(f"select code, id from units_of_measure where company_id='{BUYER}' and status='attivo'")}
psql(f"insert into products (id, company_id, archive_id, code, description) values ('{PRODUCT}','{BUYER}','{ARCHIVE}','PROVA-CAR','Prodotto di prova carico') on conflict (id) do nothing")
TOKEN = http("/auth/v1/token?grant_type=password", {"email": "viktor@example.com", "password": PASSWORD})[1]["access_token"]


class Order:
    """items: (codice fornitore, quantità ordinata, U.M. d'acquisto, U.M. di magazzino). docs: (stato collegamento, righe)."""

    def __init__(self, n, items, docs, names=None):
        self.id = str(uuid.uuid4()); self.items = []
        sql = [f"begin; set local app.customer_order_edit='on';",
               f"insert into purchase_orders (id, company_id, archive_id, supplier_record_id, relation_id, destination_location_id, number, status, sent_at, delivery_date, notes) values "
               f"('{self.id}','{BUYER}','{ARCHIVE}','{SUPPLIER}','{RELATION}','{LOCATION}','PROVA-CAR-{TAG}-{n}','inviato',now(),now()::date,'Prova carico');"]
        for i, (code, q, pur, stock) in enumerate(items):
            iid = str(uuid.uuid4()); self.items.append(iid)
            same = pur == stock
            name = (names[i] if names else f"Prova riga {i + 1}").replace("'", "''")
            sql.append("insert into purchase_order_items (id, company_id, order_id, product_id, ordered_quantity, unit_id, unit_code, purchase_quantity, purchase_unit_id, purchase_unit_code, "
                       "stock_unit_id, conversion_mode, supplier_product_code, price_unit_id, price_unit_code, unit_cost, product_name, product_code, created_at) values "
                       f"('{iid}','{BUYER}','{self.id}','{PRODUCT}',{q if same else 'NULL'},'{UNITS[stock]}','{stock}',{q},'{UNITS[pur]}','{pur}','{UNITS[stock]}',"
                       f"{'$$stessa$$' if same else 'NULL'},{'NULL' if code is None else '$$' + code + '$$'},'{UNITS['kg']}','kg',2,'{name}','PROVA-CAR',now() + interval '{i} seconds');")
        self.docs = []
        for k, (link, lines) in enumerate(docs):
            did = str(uuid.uuid4()); self.docs.append(did)
            sql.append("insert into supplier_delivery_documents (id, source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, purchase_order_id, buyer_company_id, link_status, consegna_stato, consegna_at, lines) values "
                       f"('{did}','trevi_incassi','prova-car-{TAG}-{n}-{k}','{SELLER}','ddt','PC{n}{k}',now()::date,'C001','{self.id}','{BUYER}','{link}','consegnato',now() - interval '2 hours',$j${json.dumps(lines)}$j$::jsonb);")
        sql.append("commit;")
        psql("\n".join(sql))
        self.item_versions = {r["id"]: r["v"] for r in rows(f"select id, updated_at as v from purchase_order_items where order_id='{self.id}'")}
        self.key = str(uuid.uuid4())

    def line(self, i, outcome, qty, stock=None, doc=None, confirmed=None, cost=2, missing=None, extra=None):
        stock = qty if stock is None else stock
        base = {"order_item_id": self.items[i], "delivery_item_id": None, "version": self.item_versions[self.items[i]],
                "receipt_id": None, "receipt_version": None, "receipt_item_id": None, "receipt_item_version": None,
                "outcome": outcome, "quantity": qty, "arrived_quantity": qty, "verified_quantity": stock, "declared_stock_quantity": stock,
                "excess_confirmed": outcome == "eccedenza" if confirmed is None else confirmed,
                "ddt_document_id": self.docs[doc] if doc is not None else None,
                "unit_cost": cost, "price_unit_code": "kg", "price_quantity": stock if stock else None, "reason": "qualita",
                "substitute_product_id": None, "substitute_quantity": None, "missing_reason": missing, "notes": None,
                "producer": None, "lot": None, "expiry": None}
        if extra:
            base.update(extra)
        return base

    def extra(self, position, qty, doc=0):
        """Riga in più del documento caricata a parte: nessuna riga d'ordine, solo la posizione nel DDT."""
        return {"order_item_id": None, "delivery_item_id": None, "version": "", "extra_line_position": position, "ddt_document_id": self.docs[doc],
                "receipt_id": None, "receipt_version": None, "receipt_item_id": None, "receipt_item_version": None,
                "outcome": "ok", "quantity": qty, "arrived_quantity": qty, "verified_quantity": qty, "declared_stock_quantity": qty,
                "excess_confirmed": False, "unit_cost": 99, "price_unit_code": "kg", "price_quantity": qty, "reason": "non_ordinato",  # 99: il prezzo inviato va ignorato
                "substitute_product_id": None, "substitute_quantity": None, "missing_reason": None, "notes": None, "producer": None, "lot": None, "expiry": None}

    def receive(self, lines, new_key=False):
        if new_key:
            self.key = str(uuid.uuid4())
        version = json.loads(psql(f"select to_json(updated_at) from purchase_orders where id='{self.id}'"))
        return http("/rest/v1/rpc/receive_purchase_order", {"_order_id": self.id, "_lines": lines, "_request_key": self.key, "_order_version": version,
                                                           "_delivery_id": None, "_delivery_version": None, "_notes": None}, TOKEN)

    def facts(self, status, body):
        o = self.id
        f = {"esito": "caricato" if status == 200 else "rifiutato: " + str(body.get("message", body)),
             "stato_ordine": psql(f"select status from purchase_orders where id='{o}'"),
             "righe_consegna": rows(f"select di.line_type, di.declared_quantity, di.declared_purchase_quantity, di.accepted_quantity, di.accepted_purchase_quantity, di.status, di.unit_code "
                                    f"from purchase_delivery_items di join purchase_deliveries d on d.id=di.delivery_id left join purchase_order_items oi on oi.id=di.order_item_id where d.order_id='{o}' order by oi.created_at nulls last, di.created_at"),
             "righe_carico": rows(f"select ri.verified_quantity, ri.unit_code, ri.unit_cost, ri.price_quantity, ri.price_unit_code, (ri.order_item_id is not null) as con_riga_ordine, r.status "
                                  f"from goods_receipt_items ri join goods_receipts r on r.id=ri.receipt_id left join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o}' order by oi.created_at nulls last, ri.created_at"),
             "lotti": rows(f"select l.initial_quantity, l.unit_code, l.unit_cost from stock_lots l join goods_receipt_items ri on ri.id=l.goods_receipt_item_id join goods_receipts r on r.id=ri.receipt_id "
                           f"left join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o}' order by oi.created_at nulls last, l.created_at"),
             "movimenti": rows(f"select m.movement_type, m.quantity, m.unit_code from inventory_movements m join stock_lots l on l.id=m.stock_lot_id join goods_receipt_items ri on ri.id=l.goods_receipt_item_id "
                               f"join goods_receipts r on r.id=ri.receipt_id left join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o}' order by oi.created_at nulls last, m.created_at"),
             "contestazioni": rows(f"select dd.reason, dd.status from purchase_delivery_disputes dd join purchase_delivery_items di on di.id=dd.delivery_item_id join purchase_deliveries d on d.id=di.delivery_id where d.order_id='{o}' order by dd.reason, dd.status"),
             "eccedenze_registrate": int(psql(f"select coalesce(sum(jsonb_array_length(detail->'excess_lines')),0) from audit_events where action='purchase_order.received_atomic' and detail->>'order_id'='{o}' and detail ? 'excess_lines'")),
             "carichi": int(psql(f"select count(*) from goods_receipts where order_id='{o}'"))}
        return f


def L(code, qty, um="kg", price=3.5, **more):
    return {"code": code, "description": "Riga prova", "qty": qty, "um": um, "um_normalized": um.lower(), "price": price, "needs_review": False, **more}


KG1 = [("TKG", 1, "kg", "kg")]
SCENARIOS = {}


def scenario(name, same_as_before=True):
    def wrap(fn):
        SCENARIOS[name] = (fn, same_as_before); return fn
    return wrap


# ---------- Senza codici ripetuti: devono dare lo stesso risultato di prima ----------
@scenario("S01 tutto OK in kg")
def s01(n):
    o = Order(n, [("TKG", 5, "kg", "kg")], [("collegato", [L("TKG", 5)])]); return o, o.receive([o.line(0, "ok", 5)])

@scenario("S02 kg in più confermati con il DDT")
def s02(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("S03 kg in più oltre il DDT: rifiutato")
def s03(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.6, doc=0)])

@scenario("S04 kg in più senza conferma esplicita: rifiutato")
def s04(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0, confirmed=False)])

@scenario("S05 OK con quantità sopra l'ordinato: rifiutato")
def s05(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "ok", 1.55, doc=0)])

@scenario("S06 pezzi in più coperti dal DDT: caricati", same_as_before=False)
def s06(n):
    o = Order(n, [("TPZ", 1, "pz", "pz")], [("collegato", [L("TPZ", 2, "pz")])]); return o, o.receive([o.line(0, "eccedenza", 2, doc=0)])

@scenario("S07 kg in più con documento non collegato: rifiutato")
def s07(n):
    o = Order(n, KG1, [("da_controllare", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("S08 una riga parziale e una mancante")
def s08(n):
    o = Order(n, [("TA", 10, "kg", "kg"), ("TB", 4, "kg", "kg")], [("collegato", [L("TA", 6)])])
    return o, o.receive([o.line(0, "parziale", 6), o.line(1, "mancante", 0, missing="Non consegnato")])

@scenario("S09 pezzi ordinati, kg a magazzino dal DDT")
def s09(n):
    o = Order(n, [("TPK", 2, "pz", "kg")], [("collegato", [L("TPK", 1.8)])]); return o, o.receive([o.line(0, "ok", 2, stock=1.8)])

@scenario("S10 stessa conferma inviata due volte: un solo carico")
def s10(n):
    o = Order(n, [("TKG", 5, "kg", "kg")], [("collegato", [L("TKG", 5)])]); o.receive([o.line(0, "ok", 5)])
    s, b = o.receive([o.line(0, "ok", 5)]); assert b.get("duplicate") is True, b
    return o, (s, b)

@scenario("S11 kg in più con due documenti: rifiutato")
def s11(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55)]), ("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("S12 kg in più ma il documento non ha quell'articolo: rifiutato")
def s12(n):
    o = Order(n, KG1, [("collegato", [L("ALTRO", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("S13 kg in più su riga senza codice fornitore: rifiutato")
def s13(n):
    o = Order(n, [(None, 1, "kg", "kg")], [("collegato", [L("TKG", 1.55)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("S14 due articoli diversi: uno OK, uno con kg in più")
def s14(n):
    o = Order(n, [("TA", 3, "kg", "kg"), ("TB", 1, "kg", "kg")], [("collegato", [L("TA", 3), L("TB", 1.4)])])
    return o, o.receive([o.line(0, "ok", 3), o.line(1, "eccedenza", 1.4, doc=0)])

@scenario("S15 codice ripetuto ma senza kg in più: caricato come prima")
def s15(n):
    o = Order(n, [("TR", 10, "kg", "kg"), ("TR", 6, "kg", "kg")], [("collegato", [L("TR", 10), L("TR", 6), L("TR", 2)])])
    return o, o.receive([o.line(0, "ok", 10), o.line(1, "ok", 6)])

@scenario("S16 kg in più con unità del documento non in kg: rifiutato", same_as_before=False)
def s16(n):
    o = Order(n, KG1, [("collegato", [L("TKG", 1.55, "cs")])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])


# ---------- Codici ripetuti: prima rifiutati, ora abbinati riga per riga ----------
@scenario("R01 codice ripetuto nel documento, kg in più", same_as_before=False)
def r01(n):
    o = Order(n, [("TR", 1, "kg", "kg")], [("collegato", [L("TR", 1.55), L("TR", 0.5)])]); return o, o.receive([o.line(0, "eccedenza", 1.55, doc=0)])

@scenario("R02 codice ripetuto in ordine e documento, kg in più sulla seconda riga", same_as_before=False)
def r02(n):
    o = Order(n, [("TR", 10, "kg", "kg"), ("TR", 6, "kg", "kg")], [("collegato", [L("TR", 6.4), L("TR", 10)])])
    return o, o.receive([o.line(0, "ok", 10), o.line(1, "eccedenza", 6.4, doc=0)])

@scenario("R03 codice ripetuto: kg in più oltre la PROPRIA riga del documento, rifiutato", same_as_before=False)
def r03(n):
    o = Order(n, [("TR", 1, "kg", "kg"), ("TR", 1, "kg", "kg")], [("collegato", [L("TR", 1.2), L("TR", 1.8)])])
    return o, o.receive([o.line(0, "eccedenza", 1.8, doc=0), o.line(1, "eccedenza", 1.8, doc=0)])

@scenario("R04 codice ripetuto nell'ordine, una sola riga nel documento: kg in più sulla riga senza documento, rifiutato", same_as_before=False)
def r04(n):
    o = Order(n, [("TR", 1, "kg", "kg"), ("TR", 1, "kg", "kg")], [("collegato", [L("TR", 1.5)])])
    return o, o.receive([o.line(0, "ok", 1), o.line(1, "eccedenza", 1.5, doc=0)])

@scenario("R05 codice ripetuto nell'ordine, una sola riga nel documento: kg in più sulla riga abbinata", same_as_before=False)
def r05(n):
    o = Order(n, [("TR", 1, "kg", "kg"), ("TR", 1, "kg", "kg")], [("collegato", [L("TR", 1.5)])])
    return o, o.receive([o.line(0, "eccedenza", 1.5, doc=0), o.line(1, "mancante", 0, missing="Non consegnato")])


# ---------- Righe in più del documento: caricate a parte solo per scelta, mai sommate ----------
@scenario("E01 riga in più con lo stesso codice caricata a parte: lotto separato, mai sommata", same_as_before=False)
def e01(n):
    o = Order(n, [("TR", 10, "kg", "kg")], [("collegato", [L("TR", 10, price=2.5), L("TR", 4, price=3.5)])])
    return o, o.receive([o.line(0, "ok", 10), o.extra(2, 4)])

@scenario("E02 riga in più già caricata: non si carica due volte", same_as_before=False)
def e02(n):
    o = Order(n, [("TR", 10, "kg", "kg"), ("TB", 5, "kg", "kg")], [("collegato", [L("TR", 10), L("TR", 4)])])
    s, b = o.receive([o.line(0, "ok", 10), o.line(1, "mancante", 0, missing="Arriva domani"), o.extra(2, 4)]); assert s == 200, b
    return o, o.receive([o.line(1, "ok", 5), o.extra(2, 4)], new_key=True)

@scenario("E03 riga in più di un articolo non ordinato: non caricabile da qui", same_as_before=False)
def e03(n):
    o = Order(n, [("TR", 10, "kg", "kg")], [("collegato", [L("TR", 10), L("ZZ", 3)])]); return o, o.receive([o.line(0, "ok", 10), o.extra(2, 3)])

@scenario("E04 una riga già abbinata non si può caricare come riga in più", same_as_before=False)
def e04(n):
    o = Order(n, [("TR", 10, "kg", "kg")], [("collegato", [L("TR", 10), L("TR", 4)])]); return o, o.receive([o.line(0, "ok", 10), o.extra(1, 10)])

@scenario("E05 riga in più con quantità sopra il documento: rifiutata", same_as_before=False)
def e05(n):
    o = Order(n, [("TR", 10, "kg", "kg")], [("collegato", [L("TR", 10), L("TR", 4)])]); return o, o.receive([o.line(0, "ok", 10), o.extra(2, 4.5)])

@scenario("E06 riga in più in cartoni con magazzino in kg: non caricabile da qui", same_as_before=False)
def e06(n):
    o = Order(n, [("TR", 10, "kg", "kg")], [("collegato", [L("TR", 10), L("TR", 2, "ct")])]); return o, o.receive([o.line(0, "ok", 10), o.extra(2, 2)])


def want(facts, esito=None, stato=None, lotti=None, carichi=None, eccedenze=None):
    if esito is not None:
        assert esito in facts["esito"], f"esito {facts['esito']!r}, atteso {esito!r}"
    if stato is not None:
        assert facts["stato_ordine"] == stato, f"stato {facts['stato_ordine']}, atteso {stato}"
    if lotti is not None:
        got = [(l["initial_quantity"], l["unit_cost"]) for l in facts["lotti"]]
        assert got == lotti, f"lotti {got}, attesi {lotti}"
    if carichi is not None:
        assert facts["carichi"] == carichi, f"carichi {facts['carichi']}, attesi {carichi}"
    if eccedenze is not None:
        assert facts["eccedenze_registrate"] == eccedenze, f"eccedenze {facts['eccedenze_registrate']}, attese {eccedenze}"


def x_e01(f):
    want(f, "caricato", "consegnato", [(10, 2), (4, 3.5)], 1)  # due lotti: 10 e 4, mai 14; il prezzo della riga in più è quello del documento
    assert [r["con_riga_ordine"] for r in f["righe_carico"]] == [True, False], f["righe_carico"]
    assert [r["line_type"] for r in f["righe_consegna"]] == ["ordinata", "aggiunta_fornitore"], f["righe_consegna"]
    assert f["contestazioni"] == [], f["contestazioni"]


EXPECTED = {
    "S06": lambda f: want(f, "caricato", "consegnato", [(2, 2)], 1, 1),
    "R01": lambda f: want(f, "caricato", "consegnato", [(1.55, 2)], 1, 1),
    "R02": lambda f: want(f, "caricato", "consegnato", [(10, 2), (6.4, 2)], 1, 1),
    "R03": lambda f: want(f, "quantità superiore al DDT", "inviato", [], 0, 0),
    "R04": lambda f: want(f, "riga DDT mancante", "inviato", [], 0, 0),
    "R05": lambda f: want(f, "caricato", "parzialmente_consegnato", [(1.5, 2)], 1, 1),
    "E01": x_e01,
    "E02": lambda f: want(f, "Già caricata a parte", "parzialmente_consegnato", [(10, 2), (4, 3.5)], 1),
    "E03": lambda f: want(f, "Articolo non ordinato", "inviato", [], 0),
    "E04": lambda f: want(f, "non è una riga in più", "inviato", [], 0),
    "E05": lambda f: want(f, "quantità superiore al documento", "inviato", [], 0),
    "E06": lambda f: want(f, "diversa dal magazzino", "inviato", [], 0),
}


def negative(out):
    """Prova negativa voluta: un esito sbagliato (righe sommate in un solo lotto da 14) deve essere segnalato."""
    try:
        want(out["E01 riga in più con lo stesso codice caricata a parte: lotto separato, mai sommata"], lotti=[(14, 2)])
    except AssertionError:
        return True
    return False


def main():
    args = sys.argv[1:]
    only = None
    if "--only" in args:
        only = args[args.index("--only") + 1]
    out = {}
    for n, (name, (fn, _)) in enumerate(SCENARIOS.items(), start=1):
        if only and not name.startswith(only):
            continue
        try:
            o, (status, body) = fn(n)
            out[name] = o.facts(status, body)
        except Exception as e:  # noqa: BLE001
            out[name] = {"errore_di_prova": str(e)}
    if "--save" in args:
        json.dump(out, open(args[args.index("--save") + 1], "w"), ensure_ascii=False, indent=1, sort_keys=True)
        for k, v in out.items():
            print(f"{k}: {v.get('esito', v)} · ordine {v.get('stato_ordine')}")
        return 0
    failed = 0
    before = json.load(open(args[args.index("--compare") + 1])) if "--compare" in args else None
    for name, facts in out.items():
        problems = []
        same = SCENARIOS[name][1]
        if before is not None and same and name in before and before[name] != facts:
            problems.append(f"diverso da prima: prima {json.dumps(before[name], ensure_ascii=False)} · ora {json.dumps(facts, ensure_ascii=False)}")
        if before is not None and same and name not in before:
            problems.append("manca nella fotografia di prima")
        check = EXPECTED.get(name[:3])
        if check:
            try:
                check(facts)
            except AssertionError as e:
                problems.append(f"esito atteso non rispettato: {e} · {json.dumps(facts, ensure_ascii=False)}")
        failed += bool(problems)
        tag = "uguale a prima" if (before is not None and same) else "esito atteso"
        print(f"{'OK      ' if not problems else 'FALLITA '} {name}" + (f" ({tag})" if not problems else " — " + " | ".join(problems)))
    total = len(out)
    if not only:
        total += 1; neg = negative(out); failed += not neg
        print(f"{'OK      ' if neg else 'FALLITA '} Prova negativa voluta: un esito sbagliato viene segnalato")
        off = psql("select count(*) from delivery_auto_close_settings where activated_at is not null") == "0"
        total += 1; failed += not off
        print(f"{'OK      ' if off else 'FALLITA '} Chiusura automatica spenta")
    print(f"\n{total - failed} prove superate su {total}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
