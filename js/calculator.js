(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TerangaCalc = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function interpolateKeyed(map, amount) {
    if (!map || typeof map !== 'object') return num(map);
    if (map[String(amount)] != null) return num(map[String(amount)]);
    var keys = Object.keys(map).map(Number).filter(isFinite).sort(function (x, y) { return x - y; });
    if (!keys.length) return 0;
    if (amount <= keys[0]) return num(map[String(keys[0])]);
    if (amount >= keys[keys.length - 1]) return num(map[String(keys[keys.length - 1])]);
    for (var i = 0; i < keys.length - 1; i++) {
      var lo = keys[i], hi = keys[i + 1];
      if (amount >= lo && amount <= hi) {
        var t = (amount - lo) / (hi - lo);
        return lerp(num(map[String(lo)]), num(map[String(hi)]), t);
      }
    }
    return num(map[String(keys[keys.length - 1])]);
  }

  function interpolateReceive(receiveMap, amount, rate) {
    if (receiveMap && receiveMap[String(amount)] != null) return num(receiveMap[String(amount)]);
    if (receiveMap && receiveMap['100'] != null && receiveMap['500'] != null) {
      var r100 = num(receiveMap['100']) / 100;
      var r500 = num(receiveMap['500']) / 500;
      var unit;
      if (amount <= 100) unit = r100;
      else if (amount >= 500) unit = r500;
      else unit = lerp(r100, r500, (amount - 100) / 400);
      var raw = amount * unit;
      return Math.abs(raw - Math.round(raw)) < 1e-9 ? Math.round(raw) : Math.round(raw * 10) / 10;
    }
    if (rate) {
      var converted = amount * rate;
      return Math.round(converted);
    }
    return 0;
  }

  function feeFromBands(bands, amount) {
    if (!bands || !bands.length) return 0;
    for (var i = 0; i < bands.length; i++) {
      if (amount <= bands[i].max) return num(bands[i].fee);
    }
    return num(bands[bands.length - 1].fee);
  }

  function pickPayoutQuote(corridorQuote, payout) {
    if (!corridorQuote) return null;
    if (corridorQuote.payouts) {
      if (corridorQuote.payouts[payout]) return corridorQuote.payouts[payout];
      return null;
    }
    var standard = corridorQuote.standard;
    if (!standard) return null;
    var allowed = standard.payouts || ['mobile'];
    if (allowed.indexOf(payout) === -1) return null;
    return standard;
  }

  function paymentFee(payoutQuote, payment, amount) {
    if (!payoutQuote) return 0;
    if (payoutQuote.fees) {
      var byPay = payoutQuote.fees[payment] || payoutQuote.fees.debit || payoutQuote.fees.bank;
      return interpolateKeyed(byPay, amount);
    }
    if (payoutQuote.feeBands) return feeFromBands(payoutQuote.feeBands, amount);
    if (payoutQuote.fee == null) return null;
    return num(payoutQuote.fee);
  }

  function quoteProvider(data, provider, opts) {
    var corridor = opts.corridor;
    var amount = num(opts.amount);
    var payout = opts.payout || 'mobile';
    var payment = opts.payment || (corridor === 'USD' ? 'bank' : 'debit');
    var usePromo = !!opts.usePromo;
    var verifiedFlag = provider.verified ? provider.verified[corridor] : false;
    var corridorQuote = provider.quotes && provider.quotes[corridor];

    if (!corridorQuote || verifiedFlag === false) {
      return {
        id: provider.id,
        name: provider.name,
        verified: false,
        available: false,
        reason: 'unverified'
      };
    }

    if (corridorQuote.maxAmount && amount > corridorQuote.maxAmount) {
      return {
        id: provider.id,
        name: provider.name,
        verified: true,
        available: false,
        reason: 'over_max',
        maxAmount: corridorQuote.maxAmount
      };
    }

    var payoutQuote = pickPayoutQuote(corridorQuote, payout);
    if (!payoutQuote) {
      return {
        id: provider.id,
        name: provider.name,
        verified: verifiedFlag === true || verifiedFlag === 'receive_only',
        available: false,
        reason: 'payout_unavailable'
      };
    }

    var promo = corridorQuote.promo;
    var rate = payoutQuote.rate || (corridorQuote.standard && corridorQuote.standard.rate) || null;
    var receive = interpolateReceive(payoutQuote.receive, amount, rate);
    var fee = paymentFee(payoutQuote, payment, amount);
    var feePlacement = corridorQuote.feePlacement || 'on_top';
    var promoApplied = false;
    var feeUnverified = !!(payoutQuote.feeUnverified || (corridorQuote.standard && corridorQuote.standard.feeUnverified));

    if (usePromo && promo) {
      if (promo.cap && amount > promo.cap) {
        promoApplied = false;
      } else {
        promoApplied = true;
        if (promo.receive) receive = interpolateReceive(promo.receive, amount, promo.rate || rate);
        if (promo.fee != null) {
          fee = num(promo.fee);
          feeUnverified = false;
        }
      }
    }

    if (feePlacement === 'deducted' && fee != null) {
      receive = interpolateReceive(null, Math.max(0, amount - fee), rate);
    }

    var senderPays = fee == null ? null : (feePlacement === 'on_top' ? amount + fee : amount);
    var sampled = amount === 100 || amount === 500;
    var estimated = !sampled;

    return {
      id: provider.id,
      name: provider.name,
      mark: provider.mark,
      color: provider.color,
      textColor: provider.textColor,
      url: provider.url && provider.url[corridor],
      dataOnly: !!provider.dataOnly,
      verified: verifiedFlag === true || verifiedFlag === 'receive_only',
      receiveOnly: verifiedFlag === 'receive_only',
      available: true,
      amount: amount,
      corridor: corridor,
      payout: payout,
      payment: payment,
      rate: rate,
      fee: fee,
      feeUnverified: feeUnverified && fee == null,
      feePlacement: feePlacement,
      senderPays: senderPays,
      receive: receive,
      estimated: estimated,
      promoApplied: promoApplied,
      promo: promoApplied ? promo : null,
      notes: provider.notes
    };
  }

  function rankQuotes(data, opts) {
    var corridor = opts.corridor;
    var amount = num(opts.amount);
    var payout = opts.payout || data.corridors[corridor].defaultPayout;
    var payment = opts.payment || data.corridors[corridor].defaultPayment;
    var rows = [];
    (data.providers || []).forEach(function (p) {
      var q = quoteProvider(data, p, {
        corridor: corridor,
        amount: amount,
        payout: payout,
        payment: payment,
        usePromo: false
      });
      if (q.available && q.verified) rows.push(q);
    });
    rows.sort(function (a, b) {
      var av = (a.senderPays && a.senderPays > 0) ? (a.receive / a.senderPays) : null;
      var bv = (b.senderPays && b.senderPays > 0) ? (b.receive / b.senderPays) : null;
      if (av != null && bv != null && bv !== av) return bv - av;
      if (av != null && bv == null) return -1;
      if (av == null && bv != null) return 1;
      if (b.receive !== a.receive) return b.receive - a.receive;
      var ap = a.senderPays == null ? Infinity : a.senderPays;
      var bp = b.senderPays == null ? Infinity : b.senderPays;
      return ap - bp;
    });
    return rows;
  }

  function unavailableQuotes(data, opts) {
    var out = [];
    (data.providers || []).forEach(function (p) {
      var q = quoteProvider(data, p, {
        corridor: opts.corridor,
        amount: opts.amount,
        payout: opts.payout,
        payment: opts.payment,
        usePromo: false
      });
      if (q.verified && !q.available) out.push(q);
    });
    return out;
  }

  function promoQuotes(data, opts) {
    var out = [];
    (data.providers || []).forEach(function (p) {
      var corridorQuote = p.quotes && p.quotes[opts.corridor];
      if (!corridorQuote || !corridorQuote.promo) return;
      var q = quoteProvider(data, p, {
        corridor: opts.corridor,
        amount: opts.amount,
        payout: opts.payout,
        payment: opts.payment,
        usePromo: true
      });
      if (q.available && q.promoApplied) out.push(q);
    });
    return out;
  }

  function unverifiedFor(data, corridor) {
    return (data.unverified || []).filter(function (u) {
      return (u.corridors || []).indexOf(corridor) !== -1;
    });
  }

  function midMarketReceive(data, corridor, amount, liveUsdRate) {
    var usd = liveUsdRate || data.midMarket.USD;
    var unit = corridor === 'EUR' ? data.midMarket.EUR : usd;
    return amount * unit;
  }

  function vsMarketLoss(mid, receive) {
    return mid - receive;
  }

  function solveSendAmount(data, opts) {
    var target = num(opts.targetReceive);
    var lo = 10, hi = data.corridors[opts.corridor].maxAmount || 1000;
    var best = null;
    for (var i = 0; i < 24; i++) {
      var mid = (lo + hi) / 2;
      var rows = rankQuotes(data, {
        corridor: opts.corridor,
        amount: mid,
        payout: opts.payout,
        payment: opts.payment
      });
      if (!rows.length) break;
      best = { amount: mid, quote: rows[0], rows: rows };
      if (rows[0].receive >= target) hi = mid;
      else lo = mid;
    }
    if (!best) return null;
    var rounded = Math.ceil(best.amount);
    var rows2 = rankQuotes(data, {
      corridor: opts.corridor,
      amount: rounded,
      payout: opts.payout,
      payment: opts.payment
    });
    return { amount: rounded, quote: rows2[0], rows: rows2 };
  }

  return {
    interpolateKeyed: interpolateKeyed,
    interpolateReceive: interpolateReceive,
    quoteProvider: quoteProvider,
    rankQuotes: rankQuotes,
    unavailableQuotes: unavailableQuotes,
    promoQuotes: promoQuotes,
    unverifiedFor: unverifiedFor,
    midMarketReceive: midMarketReceive,
    vsMarketLoss: vsMarketLoss,
    solveSendAmount: solveSendAmount
  };
});
