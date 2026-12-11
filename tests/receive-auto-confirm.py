"""Prove del passo 4: conferma automatica per riga, ora di partenza, segno sulla riga e «Correggi».

Solo dati inventati della bozza (ordini «PROVA-CAR-…» di «Bar Aurora Srl»), mai dati reali.
- La chiusura automatica è chiamata come nella realtà: dal sistema (chiave di servizio della sola bozza), un ordine alla volta
  (_only_order), così nessun altro ordine viene toccato.
- L'interruttore viene acceso SOLO per il fornitore di esempio e SOLO per la durata delle prove; alla fine è di nuovo spento
  (controllato dall'ultima prova). La prima prova gira con l'interruttore spento.
- «Correggi» è chiamato da utenti normali che hanno effettuato l'accesso.

Uso: python3 tests/receive-auto-confirm.py
"""
import importlib.util, json, os, sys, urllib.error, urllib.request, uuid
sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location("rsm", os.path.join(os.path.dirname(__file__), "receive-shared-match.py"))
rsm = importlib.util.module_from_spec(spec); spec.loader.exec_module(rsm)
psql, rows, http, L, BUYER, SELLER, BASE, ANON = rsm.psql, rsm.rows, rsm.http, rsm.L, rsm.BUYER, rsm.SELLER, rsm.BASE, rsm.ANON
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]  # solo verso il backend locale della bozza; mai stampata
ADMIN = rsm.TOKEN  # viktor@example.com, amministratore di Bar Aurora
RESULTS = []


def svc(method, path, body=None):
    req = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), method=method,
                                 headers={"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}", "Content-Type": "application/json", "Prefer": "return=representation"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read(); return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def auto_close(order):
    return svc("POST", "/rest/v1/rpc/auto_close_delivered_orders", {"_limit": 5, "_only_order": order.id})


def switch_rows():
    return int(psql("select count(*) from delivery_auto_close_settings where activated_at is not null"))


def new_order(n, items, lines, consegna="now() - interval '2 hours'", registrata="now() - interval '2 hours'", link="collegato", names=None):
    """Ordine di prova con un DDT consegnato; registrata = quando la consegna è arrivata da Incassi.
    «TIMBRO» = lasciata al timbro automatico (documento nuovo); «VUOTA» = documento già esistente prima del passo 4."""
    o = rsm.Order(n, items, [], names=names)
    did = str(uuid.uuid4()); o.docs.append(did)
    psql("insert into supplier_delivery_documents (id, source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, purchase_order_id, buyer_company_id, link_status, consegna_stato, consegna_at, consegna_registrata_at, lines) values "
         f"('{did}','trevi_incassi','prova-auto-{rsm.TAG}-{n}','{SELLER}','ddt','PA{n}',now()::date,'C001','{o.id}','{BUYER}','{link}','consegnato',{consegna},"
         f"{'NULL' if registrata in ('TIMBRO', 'VUOTA') else registrata},$j${json.dumps(lines)}$j$::jsonb)")
    if registrata == "VUOTA":  # un documento già esistente ha il campo vuoto: si ottiene solo togliendo il timbro al documento di prova
        st, _ = svc("PATCH", f"/rest/v1/supplier_delivery_documents?id=eq.{did}", {"consegna_registrata_at": None})
        assert st < 300, "documento di prova non aggiornato"
    o.stamped = psql(f"select consegna_registrata_at is not null from supplier_delivery_documents where id='{did}'") == "t"
    return o


def state(o):
    return {"stato": psql(f"select status from purchase_orders where id='{o.id}'"),
            "righe": rows("select ri.verified_quantity as q, (ri.auto_confirmed_at is not null) as auto, ri.id from goods_receipt_items ri join goods_receipts r on r.id=ri.receipt_id "
                          f"left join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o.id}' order by oi.created_at nulls last, ri.created_at"),
            "lotti": [float(x["q"]) for x in rows("select l.initial_quantity as q from stock_lots l join goods_receipt_items ri on ri.id=l.goods_receipt_item_id join goods_receipts r on r.id=ri.receipt_id "
                                                 f"left join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o.id}' order by oi.created_at nulls last, l.created_at")],
            "contestazioni": int(psql(f"select count(*) from purchase_delivery_disputes dd join purchase_delivery_items di on di.id=dd.delivery_item_id join purchase_deliveries d on d.id=di.delivery_id where d.order_id='{o.id}'")),
            "avvisi": rows(f"select reason from purchase_order_auto_close_issues where order_id='{o.id}' and resolved_at is null")}


def autos(s):
    return [(float(r["q"]), r["auto"]) for r in s["righe"]]


def test(name):
    def wrap(fn):
        try:
            fn(); RESULTS.append((name, None))
        except AssertionError as e:
            RESULTS.append((name, str(e) or "asserzione fallita"))
        except Exception as e:  # noqa: BLE001
            import traceback
            RESULTS.append((name, f"errore di prova: {e} · {traceback.format_exc().splitlines()[-3].strip()}"))
        return fn
    return wrap


def eq(got, want, what):
    assert got == want, f"{what}: atteso {want}, ottenuto {got}"


def fingerprint(t0):
    """Impronta dei dati che esistevano prima delle prove: deve restare identica."""
    return {t: psql(f"select md5(coalesce(string_agg(md5(x::text), '' order by x.id), '')) || ':' || count(*) from {t} x where x.created_at < '{t0}'")
            for t in ("goods_receipt_items", "goods_receipts", "stock_lots", "inventory_movements", "purchase_orders", "purchase_order_items")} | {
            "supplier_delivery_documents": psql(f"select md5(coalesce(string_agg(md5(x::text), '' order by x.id), '')) || ':' || count(*) from supplier_delivery_documents x where x.received_at < '{t0}'")}


T0 = psql("select now()")
BEFORE = fingerprint(T0)
K = lambda code, q, pur="kg", stock="kg": (code, q, pur, stock)  # noqa: E731


@test("A01 interruttore spento: nessuna conferma, nulla scritto")
def a01():
    eq(switch_rows(), 0, "interruttore acceso prima delle prove")
    o = new_order(1, [K("AK1", 10)], [L("AK1", 10)])
    st, body = auto_close(o)
    eq((st, body), (200, {"attiva": False}), "risposta con interruttore spento")
    s = state(o); eq((s["stato"], s["righe"], s["lotti"]), ("inviato", [], []), "ordine con interruttore spento")


# Da qui l'interruttore è acceso solo per il fornitore di esempio, e viene rispento in fondo.
# Runtime-only test switch: never persisted as example data or copied into future drafts.
st, activation = svc("POST", "/rest/v1/delivery_auto_close_settings", {"seller_company_id": SELLER, "activated_at": psql("select now()-interval '1 day'")})
assert st < 300, "interruttore del solo fornitore di esempio non attivato"
SHARED = {}
try:
    @test("A02 righe sicure confermate da sole, le altre restano aperte, ordine «parzialmente consegnato»")
    def a02():
        o = new_order(2, [K("AK1", 10), K("AK2", 5), K("AK3", 3), K("AK4", 2), K("AK5", 6)],
                      [L("AK1", 10), L("AK2", 4), L("AK3", 5), L("AK5", 6, needs_review=True), L("AK1", 4)])
        st, body = auto_close(o)
        eq((st, body.get("confermati_in_parte"), body.get("chiusi_con_carico"), body.get("da_controllare")), (200, 1, 0, 0), "risultato")
        s = state(o)
        eq(s["stato"], "parzialmente_consegnato", "stato ordine")
        eq(autos(s), [(10.0, True), (4.0, True), (5.0, True)], "quantità uguale, in meno e in più dal DDT")
        eq(s["lotti"], [10.0, 4.0, 5.0], "lotti: mai 14 (riga in più non sommata)")
        eq(s["contestazioni"], 0, "nessuna contestazione aperta al fornitore per le righe lasciate aperte")
        eq(int(psql(f"select count(*) from purchase_order_changes where order_id='{o.id}' and field='auto_confirmed_partial'")), 1, "traccia sull'ordine")
        # Una persona completa le righe rimaste: differenza, kg in più, mancante, da controllare, riga in più a parte.
        st, body = o.receive([o.line(3, "mancante", 0, missing="Non arrivato"),
                              o.line(4, "ok", 6), o.extra(5, 4)], new_key=True)
        eq(st, 200, f"carico manuale delle righe rimaste ({body})")
        s = state(o)
        eq(sorted(autos(s)), sorted([(10.0, True), (4.0, True), (5.0, True), (6.0, False), (4.0, False)]), "solo la prima riga resta segnata automatica")
        assert 14.0 not in s["lotti"], f"righe sommate: {s['lotti']}"
        # Una seconda esecuzione non tocca più l'ordine.
        st, body = auto_close(o); eq((body.get("confermati_in_parte"), body.get("chiusi_con_carico")), (0, 0), "seconda esecuzione")

    @test("A03 tutte le righe sicure: ordine «consegnato», ogni riga segnata")
    def a03():
        o = new_order(3, [K("AK1", 10), K("AK2", 5)], [L("AK1", 10), L("AK2", 5)])
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), body.get("confermati_in_parte")), (200, 1, 0), "risultato")
        s = state(o); eq((s["stato"], autos(s), s["lotti"]), ("consegnato", [(10.0, True), (5.0, True)], [10.0, 5.0]), "ordine")
        SHARED["a03"] = (o, s)

    @test("A04 codice ripetuto abbinato riga per riga (documento in ordine inverso)")
    def a04():
        o = new_order(4, [K("AKR", 10), K("AKR", 4)], [L("AKR", 4), L("AKR", 10)])
        st, body = auto_close(o)
        s = state(o); eq((body.get("chiusi_con_carico"), s["stato"], autos(s), s["lotti"]), (1, "consegnato", [(10.0, True), (4.0, True)], [10.0, 4.0]), "ordine")

    @test("A05 codice ripetuto con una riga in più: due confermate, la terza resta da decidere, mai sommata")
    def a05():
        o = new_order(5, [K("AKR", 10), K("AKR", 4)], [L("AKR", 10), L("AKR", 4), L("AKR", 4)])
        st, body = auto_close(o)
        s = state(o); eq((body.get("confermati_in_parte"), s["stato"], autos(s), s["lotti"]), (1, "parzialmente_consegnato", [(10.0, True), (4.0, True)], [10.0, 4.0]), "ordine")
        st, body = o.receive([o.extra(3, 4)], new_key=True)
        eq(st, 200, f"riga in più caricata a parte dopo la conferma automatica ({body})")
        eq(state(o)["lotti"], [10.0, 4.0, 4.0], "lotti separati")

    @test("A06 ordinato a cartoni, consegnato in kg: confermata, magazzino dal documento")
    def a06():
        o = new_order(6, [K("AKC", 2, "ct", "kg")], [L("AKC", 18.5)])
        st, body = auto_close(o)
        s = state(o); eq((body.get("chiusi_con_carico"), s["stato"], autos(s), s["lotti"]), (1, "consegnato", [(18.5, True)], [18.5]), "ordine")

    @test("A07 nessuna riga sicura: saltata prima di ogni scrittura, nessun avviso nuovo")
    def a07():
        o = new_order(7, [K("AK1", 10)], [L("AK1", 8, needs_review=True)])
        st, body = auto_close(o)
        s = state(o)
        eq((body.get("da_controllare"), s["stato"], s["righe"], s["lotti"]), (0, "inviato", [], []), "ordine")
        eq(s["avvisi"], [], "nessun nuovo avviso")

    @test("A08 ora di partenza: consegna registrata da 10 minuti → si aspetta, anche se l'ora del documento è di 3 ore fa")
    def a08():
        o = new_order(8, [K("AK1", 10)], [L("AK1", 10)], consegna="now() - interval '3 hours'", registrata="now() - interval '10 minutes'")
        st, body = auto_close(o)
        s = state(o); eq((body.get("chiusi_con_carico"), body.get("da_controllare"), s["stato"], s["righe"]), (0, 0, "inviato", []), "ordine non ancora maturo")

    @test("A09 ora di partenza: consegna registrata da 61 minuti → confermata")
    def a09():
        o = new_order(9, [K("AK1", 10)], [L("AK1", 10)], consegna="now() - interval '3 hours'", registrata="now() - interval '61 minutes'")
        st, body = auto_close(o); eq((body.get("chiusi_con_carico"), state(o)["stato"]), (1, "consegnato"), "ordine")

    @test("A10 ora di partenza: ora del documento di 30 minuti fa e registrazione di 2 ore fa → vale la più tarda, si aspetta")
    def a10():
        o = new_order(10, [K("AK1", 10)], [L("AK1", 10)], consegna="now() - interval '30 minutes'", registrata="now() - interval '2 hours'")
        st, body = auto_close(o); eq((body.get("chiusi_con_carico"), state(o)["stato"]), (0, "inviato"), "ordine")

    @test("A10b documento già esistente (campo vuoto): vale solo l'ora di consegna, come prima")
    def a10b():
        o = new_order(19, [K("AK1", 10)], [L("AK1", 10)], registrata="VUOTA")
        eq(o.stamped, False, "campo vuoto")
        st, body = auto_close(o); eq((body.get("chiusi_con_carico"), state(o)["stato"]), (1, "consegnato"), "ordine")

    @test("A11 documento nuovo: la registrazione della consegna viene timbrata da sola (e quindi parte l'ora da adesso)")
    def a11():
        o = new_order(11, [K("AK1", 10)], [L("AK1", 10)], registrata="TIMBRO")
        eq(o.stamped, True, "timbro automatico alla consegna")
        st, body = auto_close(o); eq((body.get("chiusi_con_carico"), state(o)["stato"]), (0, "inviato"), "ordine appena registrato")
        did = str(uuid.uuid4())
        psql("insert into supplier_delivery_documents (id, source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, buyer_company_id, link_status, lines) values "
             f"('{did}','trevi_incassi','prova-auto-{rsm.TAG}-nc','{SELLER}','ddt','PANC',now()::date,'C001','{BUYER}','da_controllare','[]'::jsonb)")
        eq(psql(f"select consegna_registrata_at is null from supplier_delivery_documents where id='{did}'"), "t", "documento non consegnato: nessun timbro")

    @test("A20 caso 17275: riprende il parziale, 0218=1,4 kg e 0152=2,1 kg, descrizione diversa non blocca")
    def a20():
        o = new_order(120, [K("ALTRO", 3), K("0218", 1), K("0152", 2)],
            [L("ALTRO", 3), L("0218", 1.4, needs_review=True, description="POMODORI CILIEGINO"), L("0152", 2.1, needs_review=True, description="ZUCCHINE MAROCCO")],
            names=["Altro", "POMODORI CILIEGINO", "ZUCCHINE IT"])
        st, body = auto_close(o)
        eq((st, body.get("confermati_in_parte"), autos(state(o))), (200, 1, [(3.0, True)]), "stato iniziale parziale")
        original = rows(f"select ri.id, md5(ri::text) as hash from goods_receipt_items ri join goods_receipts r on r.id=ri.receipt_id where r.order_id='{o.id}'")
        original_headers = rows(f"select id,md5(r::text) as hash from goods_receipts r where order_id='{o.id}'")
        original_deliveries = rows(f"select id,md5(d::text) as hash from purchase_deliveries d where order_id='{o.id}'")
        original_delivery_items = rows(f"select di.id,md5(di::text) as hash from purchase_delivery_items di join purchase_deliveries d on d.id=di.delivery_id where d.order_id='{o.id}'")
        lots = rows(f"select l.id, md5(l::text) as hash from stock_lots l join goods_receipt_items ri on ri.id=l.goods_receipt_item_id join goods_receipts r on r.id=ri.receipt_id where r.order_id='{o.id}'")
        moves = rows(f"select m.id, md5(m::text) as hash from inventory_movements m join stock_lots l on l.id=m.stock_lot_id join goods_receipt_items ri on ri.id=l.goods_receipt_item_id join goods_receipts r on r.id=ri.receipt_id where r.order_id='{o.id}'")
        # Setup only this example DDT: makes the two previously unsafe rows eligible,
        # reproducing the old partial state without replacing any function or real row.
        st, _ = svc("PATCH", f"/rest/v1/supplier_delivery_documents?id=eq.{o.docs[0]}", {"lines": [L("ALTRO", 3), L("0218", 1.4, description="POMODORI CILIEGINO"), L("0152", 2.1, description="ZUCCHINE MAROCCO")]})
        eq(st, 200, "preparazione DDT di esempio")
        before_doc = psql(f"select md5(x::text) from supplier_delivery_documents x where id='{o.docs[0]}'")
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), state(o)["stato"], autos(state(o))), (200, 1, "consegnato", [(3.0, True), (1.4, True), (2.1, True)]), "ripresa automatica")
        eq(state(o)["lotti"], [3.0, 1.4, 2.1], "lotti alla quantità del DDT")
        for table, originals in (("goods_receipt_items", original), ("goods_receipts", original_headers), ("purchase_deliveries", original_deliveries), ("purchase_delivery_items", original_delivery_items), ("stock_lots", lots), ("inventory_movements", moves)):
            for row in originals:
                eq(psql(f"select md5(x::text) from {table} x where id='{row['id']}'"), row["hash"], "storico immutato " + table)
        eq(psql(f"select md5(x::text) from supplier_delivery_documents x where id='{o.docs[0]}'"), before_doc, "DDT immutato dal job")
        eq(int(psql(f"select count(*) from stock_lots l join goods_receipt_items ri on ri.id=l.goods_receipt_item_id join goods_receipts r on r.id=ri.receipt_id join purchase_order_items oi on oi.id=ri.order_item_id where r.order_id='{o.id}' and l.product_id=oi.product_id")), 3, "lotto sul prodotto d'ordine")
        st, body = auto_close(o)
        eq((body.get("chiusi_con_carico"), body.get("confermati_in_parte"), len(state(o)["righe"])), (0, 0, 3), "secondo job senza doppioni")
        SHARED["real_case"] = o

    @test("A21 kg in meno: 2 → 1,4, chiuso alla quantità del DDT")
    def a21():
        o = new_order(121, [K("LESS", 2)], [L("LESS", 1.4)])
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), state(o)["stato"], autos(state(o))), (200, 1, "consegnato", [(1.4, True)]), "kg in meno")

    @test("A22 pezzi in più: 1 → 2, chiuso senza tetto sull'ordinato")
    def a22():
        o = new_order(122, [K("PIECES", 1, "pz", "pz")], [L("PIECES", 2, "pz")])
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), state(o)["stato"], autos(state(o))), (200, 1, "consegnato", [(2.0, True)]), "pezzi in più")

    @test("A23 pezzi in meno: 2 → 1, chiuso alla quantità del DDT")
    def a23():
        o = new_order(123, [K("PIECES", 2, "pz", "pz")], [L("PIECES", 1, "pz")])
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), state(o)["stato"], autos(state(o))), (200, 1, "consegnato", [(1.0, True)]), "pezzi in meno")

    @test("A24 unità non riconducibile: nessun carico")
    def a24():
        o = new_order(124, [K("UNIT", 2)], [L("UNIT", 2, "ct")])
        auto_close(o)
        eq((state(o)["stato"], autos(state(o))), ("inviato", []), "unità non riconducibile")

    @test("A25 più documenti: nessun carico")
    def a25():
        o = new_order(125, [K("DOC", 2)], [L("DOC", 2)])
        did = str(uuid.uuid4())
        psql("insert into supplier_delivery_documents (id,source,external_id,seller_company_id,doc_type,doc_number,doc_date,customer_code,purchase_order_id,buyer_company_id,link_status,consegna_stato,consegna_at,lines) values "
            f"('{did}','trevi_incassi','prova-two-{rsm.TAG}','{SELLER}','ddt','P125b',now()::date,'C001','{o.id}','{BUYER}','collegato','consegnato',now()-interval '2 hours',$j${json.dumps([L('DOC',2)])}$j$::jsonb)")
        auto_close(o)
        eq((state(o)["stato"], autos(state(o))), ("inviato", []), "due documenti")

    @test("A26 carico manuale parziale: mai ripreso dal sistema")
    def a26():
        o = new_order(126, [K("HAND", 2)], [L("HAND", 2)])
        st, body = o.receive([o.line(0, "parziale", 1)])
        eq(st, 200, "carico manuale")
        snapshot = state(o)
        st, body = auto_close(o)
        eq((st, body.get("chiusi_con_carico"), state(o)), (200, 0, snapshot), "il sistema non contraddice la persona")

    @test("A27 Conferma carico manuale: pezzi in più coperti dal DDT accettati")
    def a27():
        o = new_order(127, [K("HANDPZ", 1, "pz", "pz")], [L("HANDPZ", 2, "pz")])
        st, body = o.receive([o.line(0, "eccedenza", 2, doc=0)])
        eq((st, state(o)["stato"], autos(state(o))), (200, "consegnato", [(2.0, False)]), f"pezzi manuali {body}")

    @test("A28 Conferma carico manuale: oltre il DDT rifiutato senza scrivere")
    def a28():
        o = new_order(128, [K("HANDPZ", 1, "pz", "pz")], [L("HANDPZ", 2, "pz")])
        st, body = o.receive([o.line(0, "eccedenza", 3, doc=0)])
        assert st >= 400 and "superiore al DDT" in body.get("message", ""), body
        eq(autos(state(o)), [], "nessun carico oltre documento")

    @test("A29 Conferma carico manuale: quantità in meno uguale al DDT chiude")
    def a29():
        o = new_order(129, [K("HANDLESS", 2)], [L("HANDLESS", 1.4)])
        st, body = o.receive([o.line(0, "parziale", 1.4)])
        eq((st, state(o)["stato"], autos(state(o))), (200, "consegnato", [(1.4, False)]), f"manuale in meno {body}")

    # ---------- «Correggi» ----------
    def correct(item, qty, reason, token=ADMIN):
        return http("/rest/v1/rpc/correct_auto_confirmed_receipt_item", {"_receipt_item_id": item, "_quantity": qty, "_reason": reason}, token)

    def lot_of(item):
        return rows(f"select l.id, l.initial_quantity as q, l.updated_at, (select coalesce(sum(m.quantity),0) from inventory_movements m where m.stock_lot_id=l.id) as rest from stock_lots l where l.goods_receipt_item_id='{item}'")[0]

    def movements(item):
        return [(m["tipo"], float(m["q"])) for m in rows(f"select m.movement_type as tipo, m.quantity as q from inventory_movements m join stock_lots l on l.id=m.stock_lot_id where l.goods_receipt_item_id='{item}' order by m.created_at")]

    @test("A12 Correggi in meno e in più: movimento di rettifica collegato alla riga, lotto e movimento originale non toccati, «Corretta da»")
    def a12():
        o, s = SHARED["a03"]; item = s["righe"][0]["id"]
        before_lot = lot_of(item); before_row = psql(f"select md5(x::text) from goods_receipt_items x where id='{item}'")
        st, body = correct(item, 8.5, "Pesata all'arrivo: mezzo cartone in meno")
        eq((st, float(body["delta"]), float(body["lot_remaining"]), body["lot_below_zero"]), (200, -1.5, 8.5, False), f"correzione in meno ({body})")
        st, body = correct(item, 11, "Ricontato: c'era un cartone in più")
        eq((st, float(body["delta"]), float(body["previous_quantity"]), float(body["lot_remaining"])), (200, 2.5, 8.5, 11.0), f"correzione in più ({body})")
        eq(movements(item), [("entrata_acquisto", 10.0), ("rettifica", -1.5), ("rettifica", 2.5)], "movimenti del lotto")
        after_lot = lot_of(item)
        eq((float(after_lot["q"]), after_lot["updated_at"]), (float(before_lot["q"]), before_lot["updated_at"]), "lotto non toccato")
        eq(psql(f"select md5(x::text) from goods_receipt_items x where id='{item}'"), before_row, "riga del carico non toccata")
        corr = rows(f"select delta, reason, corrected_by_name, (select source_id from inventory_movements m where m.id=c.movement_id) as riga from goods_receipt_item_corrections c where receipt_item_id='{item}' order by created_at")
        eq([(float(c["delta"]), c["riga"]) for c in corr], [(-1.5, item), (2.5, item)], "correzioni collegate alla riga")
        assert all(c["corrected_by_name"] for c in corr), f"nome di chi ha corretto mancante: {corr}"
        eq(state(o)["stato"], "consegnato", "stato dell'ordine invariato")

    @test("A13 Correggi: motivo obbligatorio, stessa quantità e quantità negativa rifiutate, nulla scritto")
    def a13():
        o, s = SHARED["a03"]; item = s["righe"][1]["id"]
        for qty, reason, why in ((4, "", "motivo"), (4, "   ", "motivo"), (5, "Uguale", "già quella"), (-1, "Negativa", "quantità")):
            st, body = correct(item, qty, reason)
            assert st >= 400 and why in body.get("message", ""), f"{qty}/{reason!r}: atteso rifiuto «{why}», ottenuto {st} {body}"
        eq(movements(item), [("entrata_acquisto", 5.0)], "nessun movimento aggiunto")

    @test("A14 Correggi: permessi — amministratore e operatore dell'azienda cliente sì; trasportatore, fornitore e chi non ha accesso no")
    def a14():
        o, s = SHARED["a03"]; item = s["righe"][1]["id"]
        owner_member = psql(f"select m.id from company_members m join auth.users u on u.id=m.user_id where m.company_id='{BUYER}' and u.email='viktor@example.com'")

        def collaborator(role):
            """Collaboratore di prova con il percorso vero: invito del titolare, poi accettazione dell'invitato."""
            email = f"prova-{role}-{rsm.TAG}@example.com"
            st, inv = http("/rest/v1/rpc/create_collaborator_invitation", {"_actor_member_id": owner_member, "_first_name": "Prova", "_last_name": role.capitalize(), "_email": email, "_roles": [role]}, ADMIN)
            assert st == 200, f"invito non creato: {st} {inv}"
            st, user = svc("POST", "/auth/v1/admin/users", {"email": email, "password": rsm.PASSWORD, "email_confirm": True})
            assert st in (200, 201), f"utente di prova non creato: {st}"
            tok = http("/auth/v1/token?grant_type=password", {"email": email, "password": rsm.PASSWORD})[1]["access_token"]
            st, acc = http("/rest/v1/rpc/accept_collaborator_invitation", {"_token": inv["token"]}, tok)
            assert st == 200, f"invito non accettato: {st} {acc}"
            eq(psql(f"select string_agg(r.role::text, ',') from company_members m join company_member_roles r on r.member_id=m.id where m.user_id='{user['id']}' and m.company_id='{BUYER}' and m.status='attivo'"), role, "ruolo del collaboratore di prova")
            return tok

        st, body = correct(item, 4, "Prova trasportatore", collaborator("trasportatore"))
        assert st >= 400 and "riservata" in body.get("message", ""), f"trasportatore del cliente: atteso rifiuto, ottenuto {st} {body}"
        seller = http("/auth/v1/token?grant_type=password", {"email": "demo@example.com", "password": rsm.PASSWORD})[1]["access_token"]
        st, body = correct(item, 4, "Prova fornitore", seller)
        assert st >= 400 and "non trovata" in body.get("message", ""), f"amministratore del fornitore: atteso rifiuto, ottenuto {st} {body}"
        seller_op = http("/auth/v1/token?grant_type=password", {"email": "operatore@example.com", "password": rsm.PASSWORD})[1]["access_token"]
        st, body = correct(item, 4, "Prova operatore del fornitore", seller_op)
        assert st >= 400 and "non trovata" in body.get("message", ""), f"operatore del fornitore: atteso rifiuto, ottenuto {st} {body}"
        st, body = http("/rest/v1/rpc/correct_auto_confirmed_receipt_item", {"_receipt_item_id": item, "_quantity": 4, "_reason": "Senza accesso"})
        assert st >= 400, f"senza accesso: atteso rifiuto, ottenuto {st} {body}"
        eq(movements(item), [("entrata_acquisto", 5.0)], "nessun movimento aggiunto dai rifiuti")
        st, body = correct(item, 4.5, "Pesata dall'operatore", collaborator("operatore"))
        eq((st, float(body.get("delta", 0))), (200, -0.5), f"operatore del cliente: correzione ammessa ({body})")
        eq(movements(item), [("entrata_acquisto", 5.0), ("rettifica", -0.5)], "rettifica dell'operatore")
        # L'utente di prova nasce senza scheda personale (nome vuoto): si controlla che la correzione sia intestata a lui.
        eq(psql(f"select u.email from goods_receipt_item_corrections c join auth.users u on u.id=c.corrected_by where c.receipt_item_id='{item}'"), f"prova-operatore-{rsm.TAG}@example.com", "correzione intestata all'operatore")

    @test("A15 Correggi: una riga confermata da una persona non si corregge da qui")
    def a15():
        o = new_order(15, [K("AK1", 10)], [L("AK1", 10)], registrata="now() - interval '5 minutes'")
        st, body = o.receive([o.line(0, "ok", 10)]); eq(st, 200, f"carico manuale ({body})")
        item = state(o)["righe"][0]["id"]
        st, body = correct(item, 9, "Prova")
        assert st >= 400 and "confermate automaticamente" in body.get("message", ""), f"atteso rifiuto, ottenuto {st} {body}"

    @test("A16 Correggi: lotto sotto zero ammesso con avviso, non bloccato")
    def a16():
        o2 = new_order(17, [K("AK1", 10)], [L("AK1", 10)])
        auto_close(o2); item = state(o2)["righe"][0]["id"]; lot = lot_of(item)
        # Uscita di prova dal lotto (9,5 kg già venduti), poi correzione da 10 a 9: il lotto va a −0,5.
        psql("insert into inventory_movements (company_id, archive_id, product_id, location_id, stock_lot_id, movement_type, quantity, unit_code, notes) "
             f"select company_id, archive_id, product_id, location_id, id, 'uscita_cliente', -9.5, unit_code, 'Uscita di prova' from stock_lots where id='{lot['id']}'")
        st, body = correct(item, 9, "Ne era arrivato uno in meno")
        eq((st, float(body["lot_remaining"]), body["lot_below_zero"]), (200, -0.5, True), f"correzione sotto zero ({body})")

    @test("A17 sola lettura sui dati esistenti: ordini, DDT, carichi, lotti e movimenti di prima sono identici")
    def a17():
        after = fingerprint(T0)
        diff = [t for t in BEFORE if BEFORE[t] != after[t]]
        eq(diff, [], "tabelle con righe preesistenti cambiate")

    @test("A18 prova negativa voluta: un'attesa sbagliata (righe sommate in un lotto da 14) viene segnalata")
    def a18():
        o = new_order(18, [K("AKR", 10)], [L("AKR", 10), L("AKR", 4)])
        auto_close(o)
        try:
            eq(state(o)["lotti"], [14.0], "lotti")
        except AssertionError:
            return
        raise AssertionError("la prova sbagliata non è stata segnalata")
    if "real_case" in SHARED:
        os.makedirs("/tmp/browser/flexible-receiving", exist_ok=True)
        with open("/tmp/browser/flexible-receiving/order.json", "w") as f:
            json.dump({"id": SHARED["real_case"].id}, f)
finally:
    st, _ = svc("DELETE", f"/rest/v1/delivery_auto_close_settings?seller_company_id=eq.{SELLER}")


@test("A19 alla fine l'interruttore è di nuovo spento")
def a19():
    eq(switch_rows(), 0, "righe di attivazione")
    eq(svc("POST", "/rest/v1/rpc/auto_close_delivered_orders", {})[1], {"attiva": False}, "risposta della chiusura automatica")


failed = 0
for name, err in RESULTS:
    failed += bool(err)
    print(f"{'OK      ' if not err else 'FALLITA '} {name}" + (f" — {err}" if err else ""))
print(f"\n{len(RESULTS) - failed} prove superate su {len(RESULTS)}")
sys.exit(1 if failed else 0)
