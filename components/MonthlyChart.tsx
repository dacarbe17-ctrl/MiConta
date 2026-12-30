import { eur } from "@/lib/money";

export type MonthPoint = { month: string; income: number; expense: number };
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function MonthlyChart({ data }: { data: MonthPoint[] }) {
  const W = 720, H = 240, pad = { l: 8, r: 8, t: 12, b: 28 };
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const bw = (W - pad.l - pad.r) / data.length;
  const h = (v: number) => ((H - pad.t - pad.b) * Math.max(0, v)) / max;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ingresos y gastos por mes" style={{ width: "100%", height: "auto" }}>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--mc-border)" />
        {data.map((d, i) => {
          const x = pad.l + i * bw;
          const w = bw * 0.34;
          return (
            <g key={d.month}>
              <rect x={x + bw * 0.12} y={H - pad.b - h(d.income)} width={w} height={h(d.income)} rx={3} fill="var(--mc-income)"><title>{`${d.month} ingresos ${eur(d.income)}`}</title></rect>
              <rect x={x + bw * 0.12 + w + 2} y={H - pad.b - h(d.expense)} width={w} height={h(d.expense)} rx={3} fill="var(--mc-expense)"><title>{`${d.month} gastos ${eur(d.expense)}`}</title></rect>
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--mc-text-muted)">{MES[Number(d.month.slice(5)) - 1]}</text>
            </g>
          );
        })}
      </svg>
      <div className="hint" style={{ display: "flex", gap: 16 }}>
        <span><span className="income">■</span> Ingresos</span><span><span className="expense">■</span> Gastos</span>
      </div>
      <details style={{marginTop:16}}>
        <summary style={{cursor:"pointer"}}>Ver datos del gráfico</summary>
        <div style={{overflowX:"auto"}}><table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Balance</th><th>Tasa de ahorro</th></tr></thead>
          <tbody>{data.map(d=><tr key={d.month}><td>{MES[Number(d.month.slice(5))-1]}</td><td>{eur(d.income)}</td><td>{eur(d.expense)}</td><td>{eur(d.income-d.expense)}</td><td>{d.income>0?((d.income-d.expense)/d.income*100).toFixed(1)+" %":"—"}</td></tr>)}</tbody>
          <tfoot>{(()=>{const i=data.reduce((s,d)=>s+d.income,0),e=data.reduce((s,d)=>s+d.expense,0);return <tr><th>Total</th><th>{eur(i)}</th><th>{eur(e)}</th><th>{eur(i-e)}</th><th>{i>0?((i-e)/i*100).toFixed(1)+" %":"—"}</th></tr>})()}</tfoot>
        </table></div>
      </details>
    </div>
  );
}
