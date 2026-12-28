// The charts of the insight pages, drawn at the width they have on the page so text never scales.
import React, { useLayoutEffect, useRef, useState } from "react";

const INK = "#0b0c0c";
const MUTED = "#505a5f";
const RULE = "#d8dcdf";
const useBrowserLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect;

function useWidth(initial = 900) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useBrowserLayoutEffect(() => {
    const measure = () => ref.current?.clientWidth && setWidth(ref.current.clientWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return [ref, width];
}

function Tip({ x, width, children }) {
  const side = x > width / 2 ? { right: width - x + 12 } : { left: x + 12 };
  return <div className="insight-tip" style={side}>{children}</div>;
}

/** Horizontal gridlines with their values above the line, at the left edge. The top one carries the unit. */
function Grid({ ticks, y, width, format }) {
  return ticks.map((tick) => (
    <g key={tick}>
      <line x1={0} x2={width} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? INK : RULE} />
      <text x={0} y={y(tick) - 6} fontSize="14" fill={MUTED}>{format(tick, tick === ticks.at(-1))}</text>
    </g>
  ));
}

/** Tracks the item under the pointer. */
function useHover(count, left, step) {
  const [active, setActive] = useState(null);
  const onPointerMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - box.left - left) / step);
    setActive(index >= 0 && index < count ? index : null);
  };
  return [active, { onPointerMove, onPointerDown: onPointerMove, onPointerLeave: () => setActive(null) }];
}

/** One bar a year; the marked years carry their value. */
export function YearBars({ rows, marked, ticks, format, valueLabel, label, colour, muted }) {
  const [ref, width] = useWidth();
  const height = width < 560 ? 280 : 380;
  const left = 40, right = 12, top = 30, bottom = height - 30;
  const step = (width - left - right) / rows.length;
  const y = (v) => bottom - (v / ticks.at(-1)) * (bottom - top);
  const [active, handlers] = useHover(rows.length, left, step);
  const every = step < 48 ? 5 : 1;
  const row = rows[active];
  return (
    <div ref={ref} className="insight-chart">
      <svg width={width} height={height} role="img" aria-label={label} {...handlers}>
        <Grid ticks={ticks} y={y} width={width} format={format} />
        {rows.map((r, i) => {
          const x = left + i * step + step * 0.12;
          const strong = marked.includes(r.year);
          return (
            <g key={r.year}>
              <rect x={x} width={step * 0.76} y={y(r.value)} height={bottom - y(r.value)} fill={strong ? colour : muted} opacity={active === null || active === i ? 1 : 0.55} />
              {strong && <text x={x + step * 0.38} y={y(r.value) - 7} fontSize={width < 560 ? 14 : 16} fontWeight="700" textAnchor="middle" fill={INK} stroke="#fff" strokeWidth="4" paintOrder="stroke">{r.value.toFixed(0)}</text>}
              {(rows.length - 1 - i) % every === 0 && <text x={x + step * 0.38} y={height - 8} fontSize="14" textAnchor="middle" fill={MUTED}>{r.year}</text>}
            </g>
          );
        })}
      </svg>
      {row && <Tip x={left + (active + 0.5) * step} width={width}><strong>{row.year}</strong><br />{valueLabel(row)}</Tip>}
    </div>
  );
}

/** Lines over the same periods, each named at its end. */
export function Lines({ periods, series, ticks, format, valueFormat, label }) {
  const [ref, width] = useWidth();
  const narrow = width < 560;
  const height = narrow ? 300 : 380;
  const left = 40, right = narrow ? 100 : 120, top = 30, bottom = height - 30;
  const step = (width - left - right) / (periods.length - 1);
  const x = (i) => left + i * step;
  const y = (v) => bottom - (v / ticks.at(-1)) * (bottom - top);
  // A name near the bottom moves up, clear of the axis.
  const nameY = (s) => Math.min(y(s.values.at(-1)) - 3, bottom - 26);
  const [active, handlers] = useHover(periods.length, left - step / 2, step);
  const every = step < 62 ? 5 : 1;
  return (
    <div ref={ref} className="insight-chart">
      <svg width={width} height={height} role="img" aria-label={label} {...handlers}>
        <Grid ticks={ticks} y={y} width={width} format={format} />
        {active !== null && <line x1={x(active)} x2={x(active)} y1={top} y2={bottom} stroke={MUTED} />}
        {series.map((s) => (
          <g key={s.label}>
            <path d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")} fill="none" stroke={s.colour} strokeWidth="3" strokeLinejoin="round" />
            <circle cx={x(periods.length - 1)} cy={y(s.values.at(-1))} r="4.5" fill={s.colour} />
            <text x={x(periods.length - 1) + 10} y={nameY(s)} fontSize="16" fontWeight="700" fill={s.text ?? s.colour}>{s.label}</text>
            <text x={x(periods.length - 1) + 10} y={nameY(s) + 18} fontSize="16" fill={INK}>{valueFormat(s.values.at(-1))}</text>
          </g>
        ))}
        {periods.map((p, i) => (periods.length - 1 - i) % every === 0 && <text key={p} x={x(i)} y={height - 8} fontSize="14" textAnchor="middle" fill={MUTED}>{p}</text>)}
      </svg>
      {active !== null && (
        <Tip x={x(active)} width={width}>
          <strong>{periods[active]}</strong>
          {series.map((s) => <React.Fragment key={s.label}><br />{s.label}: {valueFormat(s.values[active])}</React.Fragment>)}
        </Tip>
      )}
    </div>
  );
}

/** Falls to the left of a zero line, rises to the right. */
export function ChangeBars({ rows, format, colour }) {
  const lowest = Math.min(0, ...rows.map((r) => r.value));
  const span = Math.max(0, ...rows.map((r) => r.value)) - lowest;
  const zero = (-lowest / span) * 100;
  return (
    <ul className="change-bars">
      {rows.map((r) => (
        <li key={r.name} className="change-bars__row">
          <span className="change-bars__name">{r.name}</span>
          <span className="change-bars__track">
            <span className="change-bars__zero" style={{ left: `${zero}%` }} />
            <span className="change-bars__bar" style={{ left: `${r.value < 0 ? zero - (-r.value / span) * 100 : zero}%`, width: `${(Math.abs(r.value) / span) * 100}%`, background: colour }} />
            <span className="change-bars__value" style={r.value < 0 ? { right: `${100 - zero + (-r.value / span) * 100}%` } : { left: `${zero + (r.value / span) * 100}%` }}>{format(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Groups of horizontal bars on one scale: { name, bars: [{ label, value, text, colour, textColour }] }. */
export function BarGroups({ groups, labelWidth, valueWidth }) {
  const max = Math.max(...groups.flatMap((g) => g.bars.map((b) => b.value)));
  return groups.map((g) => (
    <div key={g.name} className="bar-group" style={{ "--bar-label": labelWidth && `${labelWidth}px`, "--bar-value": valueWidth && `${valueWidth}px` }}>
      <h3 className="bar-group__name">{g.name}</h3>
      {g.bars.map((b) => (
        <div key={b.label} className="bar-group__row">
          <span className="bar-group__label" style={{ color: b.textColour ?? b.colour }}>{b.label}</span>
          <span className="bar-group__track">
            <span className="bar-group__bar" style={{ width: `${(b.value / max) * 100}%`, background: b.colour }} />
            <span className="bar-group__value">{b.text}</span>
          </span>
        </div>
      ))}
    </div>
  ));
}

const csvCell = (value) => (/[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : value);

/** The Download tab: the chart's figures as a CSV file. */
export function Download({ name, rows }) {
  const columns = Object.keys(rows[0]);
  const csv = [columns, ...rows.map((row) => columns.map((c) => row[c]))].map((line) => line.map(csvCell).join(",")).join("\n");
  return <a className="dk-link" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`${name}.csv`}>Download the data (CSV)</a>;
}
