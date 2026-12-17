/* TELEGANT – single source of truth for sizes (shop, size guide, custom-size limits). cm. Regular fit, about 10 cm chest ease. */
window.TGSizes = {
  order: ['s', 'm', 'l', 'xl', 'xxl', 'xxxl'],
  chart: {
    s:    { label: 'S',    length: 66, chest: 48, shoulder: 43, sleeve: 19, body: '86–91',   height: '165–170', weight: '55–65' },
    m:    { label: 'M',    length: 68, chest: 51, shoulder: 45, sleeve: 20, body: '92–97',   height: '170–175', weight: '65–75' },
    l:    { label: 'L',    length: 70, chest: 54, shoulder: 47, sleeve: 21, body: '98–103',  height: '175–180', weight: '75–85' },
    xl:   { label: 'XL',   length: 72, chest: 57, shoulder: 49, sleeve: 22, body: '104–109', height: '180–185', weight: '85–95' },
    xxl:  { label: 'XXL',  length: 74, chest: 60, shoulder: 51, sleeve: 23, body: '110–115', height: '185–190', weight: '95–105' },
    xxxl: { label: 'XXXL', length: 76, chest: 63, shoulder: 53, sleeve: 24, body: '116–121', height: '190–195', weight: '105–115' }
  },
  ranges: { chest: [44, 70], length: [60, 82], shoulder: [40, 58] },     // limits for the Custom option
  EASE: 10,                                                              // garment circumference minus body chest
  fromBody: function (bodyChest, bodyShoulder, torso) {                  // body measurements -> garment measurements
    return { chest: Math.round((bodyChest + this.EASE) / 2), shoulder: Math.round(bodyShoulder + 2), length: Math.round(torso + 12) };
  },
  nearest: function (chestFlat) {
    var best = 's', d = 1e9; for (var k in this.chart) { var x = Math.abs(this.chart[k].chest - chestFlat); if (x < d) { d = x; best = k; } } return best;
  },

  /* Size from the body: height, weight, and the InBody figures when the customer has them.
     Fat takes more room per kilo than muscle, so the body volume is fat mass / 0.9 + lean mass / 1.06
     and the chest is taken as proportional to the square root of volume over height. The one constant
     is calibrated so this reproduces the chart exactly at M (70 kg, 172.5 cm, 18% fat -> 51 flat), so
     it is the chart extended, not a different scale. Used by the size guide and by the pattern page. */
  COMP: { fatDensity: 0.9, leanDensity: 1.06, ease: 10, assumedFat: 20, cal: { weight: 70, height: 172.5, fat: 18, bodyChest: 92 } },
  bandOf: function (sz, key, val) { var r = this.chart[sz] && this.chart[sz][key]; if (!r) return false; var a = String(r).split(/[^0-9.]+/).filter(Boolean).map(Number); return a.length >= 2 && val >= a[0] && val <= a[1]; },
  suggestSize: function (v) {
    var C = this.COMP, h = +v.height || 0, w = +v.weight || 0, f = v.fatPct === '' || v.fatPct == null ? 0 : +v.fatPct, m = v.smm === '' || v.smm == null ? 0 : +v.smm, out = { ok: false, errors: [] };
    if (!(h >= 120 && h <= 220)) out.errors.push('height should be 120-220 cm');
    if (!(w >= 30 && w <= 200)) out.errors.push('weight should be 30-200 kg');
    if (f && !(f >= 3 && f <= 60)) out.errors.push('body fat % should be 3-60');
    if (m && !(m >= 5 && m <= 60)) out.errors.push('skeletal muscle should be 5-60 kg');
    if (out.errors.length) return out;
    var fatKg = f > 0 ? w * f / 100 : w * C.assumedFat / 100, leanKg = w - fatKg, vol = fatKg / C.fatDensity + leanKg / C.leanDensity;
    var cF = C.cal.weight * C.cal.fat / 100, cV = cF / C.fatDensity + (C.cal.weight - cF) / C.leanDensity;
    var k = C.cal.bodyChest / Math.sqrt(cV / C.cal.height);
    var bodyChest = k * Math.sqrt(vol / h), flat = Math.round((bodyChest + C.ease) / 2 * 10) / 10;
    out.ok = true; out.height = h; out.weight = w; out.fatPct = f; out.smm = m; out.assumedFat = !(f > 0);
    out.bodyChest = bodyChest; out.flat = flat; out.size = this.nearest(flat);
    out.byH = this.order.filter(function (x) { return TGSizes.bandOf(x, 'height', h); })[0] || 'm';
    out.byW = this.order.filter(function (x) { return TGSizes.bandOf(x, 'weight', w); })[0] || 'm';
    out.figures = h + ' cm, ' + w + ' kg' + (f > 0 ? ', ' + f + '% fat' : ', fat % not given') + (m > 0 ? ', ' + m + ' kg muscle' : '');
    return out;
  }
};
