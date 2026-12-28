// A stand-in for a Daraz page, with made-up buyers. The structure is the real one: stars are little
// drawings, names sit beside "Verified Purchase", and a shop can answer under a review.
interface Item {
  stars: number;
  name: string;
  text: string;
  reply?: string;
}

const star = (lit: boolean) =>
  `<div class="i-rate-star i-rate-star-readonly"><div class="i-rate-star-item"><svg width="100%" height="100%" viewBox="0 0 18 18" fill="none"><path d="M9 14L13 17L17 7Z" style="fill: rgb(230, 232, 234);"></path><path mask="url(#half_100%)" d="M9 14L13 17L17 7Z" style="fill: ${lit ? 'rgb(255, 200, 60)' : 'rgb(230, 232, 234)'};"></path></svg></div></div>`;

const item = ({ stars, name, text, reply }: Item) => `
  <div class="item">
    <div class="top"><div class="container-star"><div class="i-rate">${[1, 2, 3, 4, 5].map((n) => star(n <= stars)).join('')}</div></div></div>
    <div class="middle"><span>${name}</span><span class="verify">Verified Purchase</span></div>
    <div class="item-content"><div class="content">${text}</div><div class="skuInfo">Color Family:Navy, Size:Int:L</div>
      <div class="bottom"><span class="left"><svg viewBox="0 0 9 9"><path d="M0 0h9v9z" /></svg><span>0</span></span></div></div>
    ${reply ? `<div class="seller-reply-wrapper"><div class="item-title">Seller Response</div><div class="content">${reply}</div></div>` : ''}
  </div>`;

export const daraz = (items: Item[]) => `<!doctype html><style>.i-rate{display:flex}.i-rate-star{width:16px;height:16px}</style>
  <div class="pdp-mod-review"><h2>Ratings &amp; Reviews of Shirt</h2><div>4.6/5</div><div class="mod-reviews">${items.map(item).join('')}</div></div>`;

/** The way the same reviews look on a phone. */
export const darazPhone = (items: Item[]) => `<!doctype html><meta name="viewport" content="width=device-width"><style>
  body{margin:0;font:14px/1.45 Roboto,Arial,sans-serif;color:#212121;background:#fff}.r{display:flex;gap:10px;padding:14px 12px;border-bottom:1px solid #eee}
  .a{flex:none;width:32px;height:32px;border-radius:50%;background:#7a8ea5;color:#fff;display:grid;place-items:center}.b{flex:1}.h{display:flex;justify-content:space-between}
  .d{font-size:12px;color:#757575}.t{margin:6px 0}.s{background:#f5f5f5;padding:8px;font-size:13px}.l{display:flex;justify-content:space-between;margin-top:8px;font-size:12px;color:#757575}</style>
  <div style="padding:12px;font-size:16px">product-reviews</div>${items
    .map(
      ({ stars, name, text, reply }, i) =>
        `<div class="r"><div class="a">${name[0]}</div><div class="b"><div class="h"><b>${name}</b><span>${[1, 2, 3, 4, 5].map((n) => `<svg width="14" height="14" viewBox="0 0 24 24"><path fill="${n <= stars ? '#ffc83c' : '#e6e8ea'}" d="M12 1.8l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.4l-6.4 3.7L7.2 14 1.8 9.2 9 8.4z"/></svg>`).join(' ')}</span></div><div class="d">${10 + i} Nov 2025 | Color Family:Navy, Size:Int:L</div><div class="t">${text}</div>${reply ? `<div class="s">Seller Replied:<br>${reply}</div>` : ''}<div class="l"><span>5 Likes</span><span>0 Comment</span></div></div></div>`,
    )
    .join('')}`;
