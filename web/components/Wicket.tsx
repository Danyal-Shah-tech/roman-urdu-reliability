import type { CSSProperties } from 'react';

import { CALLS, TOPICS, total, type Call, type Row, type Topic } from '@/lib/decision';

const stands: Record<Call, 'in' | 'close' | 'out'> = { in: 'in', few: 'in', close: 'close', out: 'out' };
// Always in this order, so a topic stays in its place from one product to the next.
const places: Topic[] = ['quality', 'price', 'size', 'colour', 'delivery', 'works'];
const worst: Call[] = ['out', 'close', 'in'];

/** The stumps as the reviews left them: the five things buyers mention most, or on a phone the worst three of those. */
export function Wicket({ rows, play = false }: { rows: Row[]; play?: boolean }) {
  const called = rows
    .filter((row) => row.call !== 'few')
    .sort((a, b) => total(b) - total(a))
    .slice(0, 5);
  const up = places.flatMap((topic) => called.filter((row) => row.topic === topic));
  const forPhone = new Set([...called].sort((a, b) => worst.indexOf(a.call) - worst.indexOf(b.call)).slice(0, 3).map((row) => row.topic));
  const story = up.map((row) => `${TOPICS[row.topic]}: ${CALLS[row.call].toLowerCase()}`).join(', ');
  return (
    <div className="wickets" role="img" aria-label={up.length ? `Cricket stumps painted with what buyers talk about. ${story}.` : 'A cricket pitch with no stumps in it yet.'}>
      <Stumps rows={up} play={play} className="wicket wicket-wide" />
      <Stumps rows={up.filter((row) => forPhone.has(row.topic))} play={play} className="wicket wicket-phone" />
    </div>
  );
}

const safe = (call: Call) => stands[call] === 'in';
const Bail = ({ before = false }: { before?: boolean }) => <img className={`bail bail-on${before ? ' before' : ''}`} src="/pitch/bail-on.webp" alt="" width={330} height={285} />;

function Stumps({ rows, play, className }: { rows: Row[]; play: boolean; className: string }) {
  const middle = (rows.length - 1) / 2;
  const hit = rows.findIndex((row) => row.call === 'out');
  const brushed = rows.findIndex((row) => row.call === 'close');
  const ball = hit >= 0 ? hit : brushed;
  const at = (slot: number) => ({ '--at': slot - middle }) as CSSProperties;
  return (
    <div className={`${className}${play ? ' play' : ''}`} style={{ '--many': rows.length } as CSSProperties}>
      {rows.map(({ topic, call }, i) => {
        const state = stands[call];
        const next = rows[i + 1];
        return (
          <span key={topic} className="slot" style={at(i)}>
            {play && state !== 'in' && <img className="stump before" src={`/pitch/${topic}-in.webp`} alt="" width={690} height={930} />}
            <img className={`stump stump-${state}`} src={`/pitch/${topic}-${state}.webp`} alt="" width={690} height={930} />
            {next && (safe(call) && safe(next.call) ? <Bail /> : play && <Bail before />)}
            {state !== 'in' && <img className={`bail bail-${state}`} src="/pitch/bail-up.webp" alt="" width={330} height={285} />}
          </span>
        );
      })}
      {ball >= 0 && (
        <span className="slot" style={at(ball)}>
          <span className="ball-shadow" />
          <img className="ball" src="/pitch/ball.webp" alt="" width={330} height={345} />
        </span>
      )}
    </div>
  );
}
