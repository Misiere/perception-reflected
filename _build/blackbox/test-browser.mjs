import assert from "node:assert/strict";
import fs from "node:fs";
import { DEFAULT_INPUT, WINDOWS, END, inputAt, simulate, suvr, windowMean } from "../../models/blackbox/kinetics.mjs";
import { buildRecord } from "../../models/blackbox/record.mjs";

const html = fs.readFileSync(new URL("../../models/blackbox.html", import.meta.url),"utf8");
const presets = JSON.parse(html.match(/const PK = (\{[\s\S]+?\n\});/)[1]
  .replace(/\b(\w+):/g, '"$1":').replace(/,\s*}/g, "}"));
const toRates = ([K1,v,k4,b]) => ({K1,k2:K1/v,k3:k4*b,k4,vb:0.05});
const rows = [];
let example;
for (const [region, groups] of Object.entries(presets)) {
  if (region === "cb") continue;
  for (const [group, params] of Object.entries(groups)) {
    const rates = toRates(params), refRates = toRates(presets.cb[group]);
    for (const vascular of ["total_plasma_proxy","legacy_parent_proxy"]) {
      const input = {...DEFAULT_INPUT,vascular};
      const tg = simulate(rates,input), rf = simulate(refRates,input);
      const values = WINDOWS.map(w => suvr(tg,rf,...w));
      const dvr = tg.VT / rf.VT;
      assert(WINDOWS.every(w => suvr(rf,rf,...w) === 1));
      assert(tg.C.every(x => Number.isFinite(x) && x >= 0));
      assert(windowMean(tg,0,END) > 0);
      rows.push({rates, refRates, input, values, group, region});
      if (region === "lt" && group === "AD") {
        console.log(vascular, values, values.slice(1).map(s => 100*(s/values[0]-1)), dvr);
        if (vascular === "total_plasma_proxy")
          example = buildRecord({group,region,rates,refRates,origin:"table_2_derived",input,tg,rf,dvr,values},0,"Lateral temporal");
      }
    }
  }
}
const p = example.target.rates;
const f = simulate({...p,K1:p.K1*1.4,k2:p.k2*1.4});
const r = simulate(example.reference.rates);
assert(Math.abs(f.VT / r.VT - example.metrics.dvr) < 1e-12);
assert(Math.abs(suvr(f,r,80,100) - example.metrics.windows[0].suvr) > 0.001);
assert.throws(() => simulate({...p,k4:0}));
assert.throws(() => simulate({...p,k3:100}));
assert.throws(() => simulate(p,{...DEFAULT_INPUT,parent90:0.1}));
assert.throws(() => suvr(f,r,80.01,100));
const delayed = {...DEFAULT_INPUT,delay_min:1.02};
assert.equal(simulate(p,delayed).C[20],0);
assert(Math.abs(inputAt(90)[0] / inputAt(90)[1] - 0.173) < 1e-12);
if (process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({example,rows}));
console.log(`Passed browser engine tests across ${rows.length} preset/proxy combinations.`);
