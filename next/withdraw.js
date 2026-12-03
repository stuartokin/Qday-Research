/* Hides claims that have no checked source (status "withdrawn" in data/claims.json) before the page starts.
   The data files are not changed: if a later search finds a source, the claim shows again by itself.
   How each claim is hidden comes from the register (`remove`): blank some fields, drop the list item that holds it,
   or cut its words out of a piece of page text. Used by index.html's loader; tested by tests/withdraw.test.mjs. */
(function (g) {
  function applyWithdrawn(claims, data) {
    var list = (claims && claims.claims) || [], drops = [], gone = [];
    list.forEach(function (c) {
      if (c.status !== 'withdrawn' || !data[c.file]) return;
      var r = c.remove || { blank: true }, keys = String(c.path).match(/[^.[\]]+/g) || [], root = data[c.file];
      try {
        if (r.cut != null) {                                   // text.json: panes.<k>[n] or html.<k>[n]
          var t = root[keys[0]] && root[keys[0]][keys[1]];
          if (t && typeof t.html === 'string' && r.cut && t.html.indexOf(r.cut) >= 0) { t.html = t.html.replace(r.cut, ''); gone.push(c.id); }
          return;
        }
        if (r.drop) {                                          // drop the innermost list item on the path
          var o = root, at = null;
          for (var i = 0; i < keys.length; i++) {
            if (Array.isArray(o) && /^\d+$/.test(keys[i])) at = { arr: o, i: +keys[i] };
            if (i === keys.length - 1 && !at && o && typeof o === 'object') { delete o[keys[i]]; gone.push(c.id); return; }
            o = o == null ? o : o[keys[i]];
          }
          if (at) { drops.push(at); gone.push(c.id); }
          return;
        }
        var p = root;                                          // blank fields of the object that holds the claim
        for (var j = 0; j < keys.length - 1; j++) p = p[keys[j]];
        var fields = Array.isArray(r.blank) ? r.blank : [keys[keys.length - 1]];
        fields.forEach(function (f) { if (p && f in p) p[f] = ''; });
        gone.push(c.id);
      } catch (e) { /* a path that no longer fits the data: leave it */ }
    });
    // Remove list items last, highest index first, so earlier indexes still point at the right item
    drops.sort(function (a, b) { return b.i - a.i; }).forEach(function (d) { d.arr.splice(d.i, 1); });
    return gone;
  }
  // Before anything is removed: mark each claim's place in the data with its id (a hidden `_c` on the object or list
  // that holds it: _c[field] for a field, _c[''] on a list item that is a claim as a whole), so the page can show a
  // claim's source next to it even after other items have been dropped and indexes have moved.
  function tagClaims(claims, data) {
    var list = (claims && claims.claims) || [];
    function tag(o, k, id) {
      if (!o || typeof o !== 'object') return;
      if (!Object.prototype.hasOwnProperty.call(o, '_c')) Object.defineProperty(o, '_c', { value: {}, enumerable: false });
      o._c[k] = id;
    }
    list.forEach(function (c) {
      var keys = String(c.path).match(/[^.[\]]+/g) || [], o = data[c.file];
      if (!o) return;
      try {
        for (var i = 0; i < keys.length - 1; i++) o = o[keys[i]];
        var last = keys[keys.length - 1];
        tag(o, last, c.id);
        if (o && o[last] && typeof o[last] === 'object') tag(o[last], '', c.id);
      } catch (e) { /* path no longer fits */ }
    });
  }
  g.applyWithdrawn = applyWithdrawn;
  g.tagClaims = tagClaims;
})(typeof window !== 'undefined' ? window : globalThis);
