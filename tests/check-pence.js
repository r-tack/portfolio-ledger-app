// London prices in pence: checks the page's portfolio maths with made-up data.
// Yahoo quotes London shares in pence ("GBp"); a broker may write trade prices in pence ("GBX")
// or in pounds ("GBP"). Either way a position must be valued in pounds, then in euro.
//
//   node tests/check-pence.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'portfolio-ledger.html'), 'utf8');
const core = html.match(/<script id="core-js">([\s\S]*?)<\/script>/)[1];
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(core, ctx);
const C = ctx.window.Core;

const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  —  ' + JSON.stringify(detail) : ''}`); };
const cols = ['Transactiedatum', 'Acties', 'Boekingsbedrag', 'Instrument', 'Instrumentsymbool', 'Instrument ISIN', 'Instrumentvaluta', 'Type'];
// 100 shares bought at 10,00 GBP (1.000 pence) for € 1.150; GBP/EUR 1,15 (EURGBP 0,87).
const doc = (action, ccy) => ({ importId: 'i', parts: 1, part: 1, importedAt: '2026-12-01T00:00:00Z', sheets: { Transacties: { columns: cols, rows: [
  ['2026-12-01', 'Storting', 2000, null, null, null, null, null],
  ['2026-12-02', action, -1150, 'Example Payments plc', 'EXPY:xlon', 'ZZ0000000033', ccy, 'Stock']] } } });
const market = {
  'EXPY.L': { symbol: 'EXPY.L', currency: 'GBp', price: 1100, closes: [['2026-12-01', 1000], ['2026-12-07', 1100]], divs: [['2026-06-01', 10]] },
  'EURGBP=X': { symbol: 'EURGBP=X', currency: 'GBP', closes: [['2026-12-01', 1 / 1.15], ['2026-12-07', 1 / 1.15]] },
  'EURUSD=X': { symbol: 'EURUSD=X', currency: 'USD', closes: [['2026-12-01', 1.1], ['2026-12-07', 1.1]] },
};
for (const [label, action, ccy] of [['broker in pence (GBX)', 'Koop 100 @ 1.000,00 GBX', 'GBX'], ['broker in pounds (GBP)', 'Koop 100 @ 10,00 GBP', 'GBP']]) {
  for (const instCcy of [ccy, 'GBP']) {
    const instruments = { 'EXPY:xlon': { saxo: 'EXPY:xlon', yahoo: 'EXPY.L', name: 'Example Payments', currency: instCcy } };
    const m = C.buildModel({ importDocs: [Object.assign({ __id: 'i' }, doc(action, ccy))], instruments, market: JSON.parse(JSON.stringify(market)), asOf: '2026-12-07', edits: {} });
    const p = m.open[0];
    // 100 × £11,00 × 1,15 = € 1.265
    check(`${label}, instrument currency ${instCcy}: value € 1.265, price £ 11, bought at £ 10`,
      p && Math.abs(p.value - 1265) < 0.01 && Math.abs(p.last - 11) < 1e-9 && Math.abs(p.avg - 10) < 1e-9 && p.ccy === 'GBP',
      p && { value: +p.value.toFixed(2), last: p.last, avg: p.avg, ccy: p.ccy });
  }
}
console.log(`\n${results.filter(Boolean).length} of ${results.length} checks passed.`);
process.exit(results.every(Boolean) ? 0 : 1);
