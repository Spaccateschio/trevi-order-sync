// Helper for tests/ddt-line-matches.py: runs today's on-screen proposal (matchIncassiLines) on the JSON read from stdin.
import { matchIncassiLines } from "../src/lib/incassi/incassi-receive";

const input = JSON.parse(await Bun.stdin.text()) as Parameters<typeof matchIncassiLines>;
console.log(JSON.stringify(matchIncassiLines(input[0], input[1])));
