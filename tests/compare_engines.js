// Replays the Python reference sequences through engine.js and compares every resulting state.
global.window = global; require('../js/data.js'); const E = require('../js/engine.js');
const seqs = require('./fixtures.json');
let steps = 0, fails = 0;
const norm = o => JSON.stringify(o, Object.keys(flat(o)).sort());
function flat(o, acc = {}) { if (o && typeof o === 'object') for (const k in o) { acc[k] = 1; flat(o[k], acc); } return acc; }
function canon(x) { // python json: ints and floats equal when numerically equal
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === 'object') { const o = {}; Object.keys(x).sort().forEach(k => o[k] = canon(x[k])); return o; }
  return x;
}
for (const [i, seq] of seqs.entries()) {
  let s = seq.start;
  for (const st of seq.steps) {
    s = E.act(s, st.action); steps++;
    const a = JSON.stringify(canon(s)), b = JSON.stringify(canon(st.state));
    if (a !== b) { fails++; if (fails < 4) { console.log('MISMATCH seq', i, 'step', steps, JSON.stringify(st.action)); console.log(' js:', a.slice(0, 600)); console.log(' py:', b.slice(0, 600)); } break; }
  }
}
console.log(`${steps} steps replayed across ${seqs.length} sequences; mismatching sequences: ${fails}`);
process.exit(fails ? 1 : 0);
