import { expect, it } from "vitest";
import { parseHomeWeekCharts, WEEK_CHARTS, weekChartBars, weekChartEmpty } from "./home-week-charts";

const days = [{ day: "2026-12-06", delivered: 8, amount: 320.5 }, { day: "2026-12-07", delivered: 7, amount: "210.00" }];

it("amministratore o operatore: importi e consegne dei 7 giorni", () => {
  const charts = parseHomeWeekCharts({ sales: true, deliveries: true, days })!;
  expect(weekChartBars(charts, "sales")).toEqual([{ day: "2026-12-06", value: 320.5 }, { day: "2026-12-07", value: 210 }]);
  expect(weekChartBars(charts, "deliveries")).toEqual([{ day: "2026-12-06", value: 8 }, { day: "2026-12-07", value: 7 }]);
});
it("solo trasportatore: consegne sì, importi mai, anche se la risposta li contenesse", () => {
  const charts = parseHomeWeekCharts({ sales: false, deliveries: true, days })!;
  expect(charts.days.every((day) => day.amount === null)).toBe(true);
  expect(weekChartBars(charts, "sales")).toBeNull();
  expect(weekChartBars(charts, "deliveries")).toHaveLength(2);
});
it("dato assente: nessun grafico, mai barre a zero inventate", () => {
  expect(parseHomeWeekCharts(null)).toBeNull();
  expect(weekChartBars(null, "deliveries")).toBeNull();
  expect(weekChartBars(parseHomeWeekCharts({ sales: true, deliveries: true, days: [{ day: "2026-12-07", delivered: 3, amount: null }] }), "sales")).toBeNull();
  expect(weekChartEmpty([{ value: 0 }, { value: 0 }])).toBe(true);
  expect(weekChartEmpty([{ value: 0 }, { value: 2 }])).toBe(false);
});

it("testi: importi dal totale DDT come in Andamento economico, mai «senza IVA»", () => {
  expect(WEEK_CHARTS.sales.title).toBe("Importi venduti · ultimi 7 giorni");
  expect(WEEK_CHARTS.sales.note).toBe("Totale DDT, come in Andamento economico.");
  expect(WEEK_CHARTS.deliveries.note).toBe("Conta solo i DDT di cui Incassi invia lo stato.");
  expect(JSON.stringify(WEEK_CHARTS).toLowerCase()).not.toContain("iva");
});
