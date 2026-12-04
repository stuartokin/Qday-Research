/* Dates on the page read "8 Jan 2034" or "Jan 2034" (Stuart, 4 Dec 2026). fmtDay / fmtMonth format a date;
   niceDateStr rewrites dates written other ways (2034-01-08, 2034-01, January 8, 2034, 8th January 2034,
   January 2034, Sept) in a piece of text; niceDates(root) does that to every text on the page under root, except
   what must stay exactly as published: quotes checked word for word, source titles (links) and code. */
(function () {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const LONG = 'January|February|March|April|May|June|July|August|September|October|November|December';
  const mi = m => MON.indexOf(String(m).slice(0, 3));
  const fmtDay = d => { d = new Date(d); return isNaN(d) ? '' : `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const fmtMonth = d => { d = new Date(d); return isNaN(d) ? '' : `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const okM = m => +m >= 1 && +m <= 12, okD = d => +d >= 1 && +d <= 31;
  function niceDateStr(s) {
    return String(s)
      .replace(/(^|[^\w.-])(\d{4})-(\d{2})-(\d{2})(?![\w-])/g, (m, p, y, mo, d) => okM(mo) && okD(d) ? `${p}${+d} ${MON[mo - 1]} ${y}` : m)
      .replace(/(^|[^\w.-])((?:19|20)\d{2})-(0[1-9]|1[0-2])(?![\w-])/g, (m, p, y, mo) => `${p}${MON[mo - 1]} ${y}`)
      .replace(new RegExp(`\\b(${LONG})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'g'), (m, M, d, y) => okD(d) ? `${+d} ${M.slice(0, 3)} ${y}` : m)
      .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${LONG})\\s+(\\d{4})\\b`, 'g'), (m, d, M, y) => okD(d) ? `${+d} ${M.slice(0, 3)} ${y}` : m)
      .replace(new RegExp(`\\b(${LONG})\\s+(\\d{4})\\b`, 'g'), (m, M, y) => `${M.slice(0, 3)} ${y}`)
      .replace(/\bSept\b/g, 'Sep');
  }
  const KEEP = 'q,blockquote,a,code,pre,script,style,textarea,input,.quote,.chkq,[data-verbatim]';
  function niceDates(root) {
    if (!root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const e = n.parentElement;
      if (!e || e.closest(KEEP) || !/\d{4}|Sept/.test(n.nodeValue)) continue;
      const t = niceDateStr(n.nodeValue);
      if (t !== n.nodeValue) n.nodeValue = t;
    }
  }
  Object.assign(window, { MON, fmtDay, fmtMonth, niceDateStr, niceDates, monthIndex: mi });
})();
