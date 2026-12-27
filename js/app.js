(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var calc = window.TerangaCalc;
  var data = null;
  var lang = 'fr';
  var corridor = 'EUR';
  var amount = 100;
  var mode = 'send';
  var payout = 'mobile';
  var payment = 'debit';
  var liveUsd = null;
  var liveCny = 7.85;
  var lastSync = null;
  var goldGram = 0;
  var karat = 18;
  var showCny = false;
  var range = '7d';

  var I18N = {
    fr: {
      liveflag: 'TAUX PRESTATAIRES',
      kicker: 'Comparateur · Dakar ⇄ diaspora',
      halal: '✓ CONFORME AUX PRINCIPES HALAL',
      h1a: 'Le taux est fixe.',
      h1b: 'Les frais sont du vol.',
      sub: 'Compare ce que ta famille reçoit en FCFA, et ce que tu paies au total. EUR et USD vers le Sénégal.',
      ticker: ['WAVE — 0€ JUSQU\'À 100€', 'WU — ÉCART VS MARCHÉ', 'OR 24K — CALCULETTE EN BAS', '655,957 — LE CHIFFRE QUI NE BOUGE JAMAIS', 'SUKUK TERANGA — BIENTÔT'],
      step1: '01 · Ton corridor',
      step2: '02 · Combien',
      send: "J'ENVOIE",
      recv: 'IL REÇOIT',
      recvHelp: 'Montant en FCFA que ta famille doit toucher :',
      payout: 'Réception',
      payment: 'Paiement',
      mobile: 'Mobile money',
      cash: 'Retrait cash',
      bank: 'Banque',
      wave: 'Wave',
      debit: 'Carte débit',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
      credit: 'Carte crédit',
      bankPay: 'Compte bancaire',
      gold: 'CALC OR',
      cny: 'COMMERCE CNY',
      sukuk: 'SUKUK',
      pispiTitle: 'Le paradoxe PI-SPI',
      pispiLead: 'Simulation pour un transfert reçu via PI-SPI, puis retiré en espèces.',
      pispiAmount: 'Montant reçu via PI-SPI (FCFA) :',
      pispiFeeTrans: 'Frais de transfert (0,8%)',
      pispiFeeCash: 'Frais de retrait cash (1%, max 5k)',
      pispiTotal: 'Total des frais',
      pispiNet: 'Reçu réellement :',
      step3: '03 · Qui coûte le moins au total',
      method: 'Méthodologie : taux prestataires mis à jour régulièrement. Classement selon le coût total pour l\'expéditeur, frais ajoutés compris, devis vérifiés seulement, hors offres premier transfert. Les montants hors 100 et 500 sont des estimations.',
      verifiedOn: 'Dernière vérification des taux :',
      unverifiedTitle: 'Prestataires non vérifiés',
      unverifiedLead: 'Ces prestataires restent visibles, hors classement, faute de devis public confirmé.',
      promoTitle: 'Offres premier transfert',
      promoLead: 'Séparées du tarif standard. Un nouveau client seulement, souvent une fois.',
      spreadTitle: 'ÉCART VÉRIFIÉ',
      spreadLead: 'd\'écart entre le meilleur et le moins bon devis vérifié, pour ce mode de réception.',
      feeOnTop: 'frais ajoutés',
      feeDeducted: 'frais déduits',
      feeUnknown: 'frais récurrents non vérifiés',
      senderPays: 'Tu paies',
      recipientGets: 'La famille reçoit',
      vsMarket: 'écart vs marché',
      senderUnknown: 'Total : frais récurrents non vérifiés',
      sendCta: 'Voir le site →',
      dataOnly: 'Données seulement',
      best: 'MEILLEUR COÛT',
      worst: 'COÛT LE PLUS ÉLEVÉ',
      unavailable: 'Indisponible pour ce mode',
      overMax: 'Maximum',
      estimate: 'Estimation',
      amountRange: 'Le comparateur couvre les montants de 10 à 1 000. Le montant saisi n\'a pas été modifié.',
      amountInvalid: 'Entre un montant valide. La saisie n\'a pas été modifiée.',
      providerMax: 'Pas de devis fiable au-delà de',
      sampledOnly: 'Devis contrôlés à 100 et 500. Les autres montants sont des estimations.',
      savedLead: 'FCFA de plus pour ta famille si tu prends le meilleur devis vérifié plutôt que le moins bon, sur ce seul envoi.',
      rateFixed: '1 € = 655,957 FCFA — ancrage, toujours',
      rateUsd: '1 $ =',
      mid: 'marché',
      faq1q: 'Pourquoi le mode de réception change le classement ?',
      faq1a: 'Western Union, par exemple, n\'applique pas le même taux au mobile money, au cash et à la banque. Un comparatif honnête fixe d\'abord le mode de réception.',
      faq2q: 'Puis-je envoyer en dollars ou en euros ?',
      faq2a: 'Oui. Les corridors pris en charge sont USD et EUR vers le Sénégal. Le dollar bouge chaque jour ; l\'euro reste ancré à 655,957 FCFA.',
      faq3q: 'D\'où sortent vos chiffres ?',
      faq3a: 'Des devis publics des opérateurs, contrôlés le 27 Déc 2026 à 18:44 ET pour 100 et 500. Ce sont des taux prestataires mis à jour régulièrement, avec méthodologie — pas un prix live garanti. Vérifie toujours le dernier écran chez l\'opérateur.',
      staleNotice: 'Certains devis n\'ont pas pu être actualisés. L\'heure de la dernière vérification réussie est conservée, et ces prestataires sont marqués comme non actualisés.',
      staleTag: 'Non actualisé',
      faq4q: 'Les offres de bienvenue sont-elles dans le classement ?',
      faq4a: 'Non. Remitly bienvenue, frais d\'accueil Sendwave, premier transfert Orange Money et bonus LemFi Cash restent dans un bloc séparé.',
      faq5q: 'Le taux va changer demain ?',
      faq5aEur: 'L\'ancrage EUR/FCFA ne bouge pas. Le taux que l\'opérateur te donne, lui, peut bouger, tout comme ses frais.',
      faq5aUsd: 'Oui. Sur le corridor USD, le taux de change et les marges des opérateurs bougent. Vérifie le FCFA net avant d\'envoyer.',
      footer: 'Taux prestataires mis à jour régulièrement, avec méthodologie. Ce ne sont pas des conseils financiers.',
      footerManual: 'taux mis à jour régulièrement',
      pollQ: 'Ton plus gros problème avec les envois d\'argent ?',
      alertTitle: 'Arrête de financer les yachts.',
      alertBody: 'Laisse ton email et ton WhatsApp. On te prévient quand un devis vérifié bouge. Zéro spam.',
      alertBtn: 'Recevoir les alertes',
      alertOk: 'C\'est bon. Tu es inscrit.',
      alertErr: 'Erreur de connexion. Réessaie.',
      consent: 'Oui, je veux recevoir les alertes taux & frais sur WhatsApp. Pas de spam.',
      goldTitle: 'La calculette or',
      goldHint: 'Or · bijoux sénégalais · prix indicatif',
      grams: 'grammes',
      weight: 'Poids',
      loading: 'Chargement…',
      recvOut: 'Envoie environ',
      via: 'via',
      soTheyGet: 'pour que ça tombe juste.',
      promoFee: 'Total avec offre',
      standardFee: 'Total standard'
    },
    en: {
      liveflag: 'PROVIDER RATES',
      kicker: 'Comparator · Dakar ⇄ diaspora',
      halal: '✓ ALIGNED WITH HALAL PRINCIPLES',
      h1a: 'The rate is fixed.',
      h1b: 'The fees are the leak.',
      sub: 'Compare the FCFA your family receives and the total you pay. EUR and USD to Senegal.',
      ticker: ['WAVE — €0 UP TO €100', 'WU — GAP VS MARKET', '24K GOLD — CALCULATOR BELOW', '655.957 — THE FIGURE THAT NEVER MOVES', 'SUKUK TERANGA — COMING SOON'],
      step1: '01 · Your corridor',
      step2: '02 · Amount',
      send: 'I SEND',
      recv: 'THEY RECEIVE',
      recvHelp: 'FCFA amount your family should receive:',
      payout: 'Payout',
      payment: 'Pay-in',
      mobile: 'Mobile money',
      cash: 'Cash pickup',
      bank: 'Bank',
      wave: 'Wave',
      debit: 'Debit card',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
      credit: 'Credit card',
      bankPay: 'Bank account',
      gold: 'GOLD CALC',
      cny: 'CNY TRADE',
      sukuk: 'SUKUK',
      pispiTitle: 'The PI-SPI paradox',
      pispiLead: 'Simulation for a transfer received via PI-SPI, then withdrawn as cash.',
      pispiAmount: 'Amount received via PI-SPI (FCFA):',
      pispiFeeTrans: 'Transfer fee (0.8%)',
      pispiFeeCash: 'Cash withdrawal fee (1%, max 5k)',
      pispiTotal: 'Total fees',
      pispiNet: 'Actually received:',
      step3: '03 · Who costs the least in total',
      method: 'Methodology: regularly updated provider rates. Ranking uses total sender cost, including fees charged on top, from verified quotes only, excluding first-transfer offers. Amounts other than 100 and 500 are estimates.',
      verifiedOn: 'Provider rates last checked:',
      unverifiedTitle: 'Unverified providers',
      unverifiedLead: 'These providers stay visible, outside the ranking, because no public quote was confirmed.',
      promoTitle: 'First-transfer offers',
      promoLead: 'Kept apart from standard pricing. New customers only, usually once.',
      spreadTitle: 'VERIFIED SPREAD',
      spreadLead: 'gap between the best and worst verified quote for this payout method.',
      feeOnTop: 'fee on top',
      feeDeducted: 'fee deducted',
      feeUnknown: 'repeat fee not verified',
      senderPays: 'You pay',
      recipientGets: 'Family receives',
      vsMarket: 'vs market',
      senderUnknown: 'Total: repeat fee not verified',
      sendCta: 'Open site →',
      dataOnly: 'Data only',
      best: 'BEST TOTAL COST',
      worst: 'HIGHEST TOTAL COST',
      unavailable: 'Not available for this method',
      overMax: 'Maximum',
      estimate: 'Estimate',
      amountRange: 'The comparator covers amounts from 10 to 1,000. Your entry was left unchanged.',
      amountInvalid: 'Enter a valid amount. Your entry was left unchanged.',
      providerMax: 'No reliable quote above',
      sampledOnly: 'Quotes checked at 100 and 500. Other amounts are estimates.',
      savedLead: 'extra FCFA for your family if you take the best verified quote instead of the worst, on this one transfer.',
      rateFixed: '€1 = 655.957 FCFA — pegged, always',
      rateUsd: '$1 =',
      mid: 'market',
      faq1q: 'Why does payout method change the ranking?',
      faq1a: 'Western Union, for example, does not use the same rate for mobile money, cash pickup, and bank deposit. A fair comparison fixes the payout method first.',
      faq2q: 'Can I send dollars or euros?',
      faq2a: 'Yes. Supported corridors are USD and EUR to Senegal. The dollar moves every day; the euro stays pegged at 655.957 FCFA.',
      faq3q: 'Where do the figures come from?',
      faq3a: 'From the providers\' public quotes, checked on Dec 27, 2026 at 6:44 PM ET for 100 and 500. These are regularly updated provider rates, with methodology — not a guaranteed live price. Always confirm the last screen with the provider.',
      staleNotice: 'Some quotes could not be refreshed. The last successful check time is kept, and those providers are marked as not refreshed.',
      staleTag: 'Not refreshed',
      faq4q: 'Are welcome offers in the ranking?',
      faq4a: 'No. Remitly welcome rate, Sendwave intro fee waiver, Orange Money first transfer, and LemFi Cash stay in a separate block.',
      faq5q: 'Will the rate change tomorrow?',
      faq5aEur: 'The EUR/FCFA peg does not move. The rate a provider gives you can still move, and so can its fees.',
      faq5aUsd: 'Yes. On the USD corridor, the exchange rate and provider margins move. Check net FCFA before you send.',
      footer: 'Regularly updated provider rates, with methodology. Not financial advice.',
      footerManual: 'rates updated regularly',
      pollQ: 'What is your biggest problem with sending money?',
      alertTitle: 'Stop funding the yachts.',
      alertBody: 'Leave your email and WhatsApp. We ping you when a verified quote moves. No spam.',
      alertBtn: 'Get alerts',
      alertOk: 'You are on the list.',
      alertErr: 'Connection error. Try again.',
      consent: 'Yes, send me rate and fee alerts on WhatsApp. No spam.',
      goldTitle: 'Gold calculator',
      goldHint: 'Gold · Senegalese jewelry · indicative price',
      grams: 'grams',
      weight: 'Weight',
      loading: 'Loading…',
      recvOut: 'Send about',
      via: 'via',
      soTheyGet: 'so the payout lands.',
      promoFee: 'Total with offer',
      standardFee: 'Standard total'
    }
  };

  var POLL = { fees: 1847, rate: 923, speed: 634, trust: 412, access: 289 };
  var POLL_L = {
    fr: { fees: 'Frais trop élevés', rate: 'Mauvais taux', speed: 'Délais trop longs', trust: 'Manque de confiance', access: 'Accès difficile' },
    en: { fees: 'Fees too high', rate: 'Poor rate', speed: 'Too slow', trust: 'Hard to trust', access: 'Hard to access' }
  };

  function t(key) { return I18N[lang][key]; }
  function locale() { return lang === 'fr' ? 'fr-FR' : 'en-US'; }
  function fmt(n, digits) {
    var d = digits == null ? (Math.abs(n - Math.round(n)) > 0.001 ? 1 : 0) : digits;
    return Number(n).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function cor() { return data.corridors[corridor]; }
  function payLabel(id) {
    if (id === 'bank') return t('bankPay');
    return t(id) || id;
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (I18N[lang][key]) el.textContent = I18N[lang][key];
    });
    $('langFr').classList.toggle('active', lang === 'fr');
    $('langEn').classList.toggle('active', lang === 'en');
    var ticks = t('ticker');
    $('tickerTrack').innerHTML = ticks.concat(ticks).map(function (s) { return '<span>' + s + '</span>'; }).join('');
    $('faqRateAnswer').textContent = corridor === 'EUR' ? t('faq5aEur') : t('faq5aUsd');
    buildPoll();
  }

  function setLang(next) {
    lang = next;
    try { localStorage.setItem('tg_lang', lang); } catch (e) {}
    applyI18n();
    buildChips();
    buildMethodChips();
    render();
    syncLabel();
  }

  function buildChips() {
    var html = '';
    Object.keys(data.corridors).forEach(function (k) {
      html += '<button class="chip' + (k === corridor ? ' active' : '') + '" data-id="' + k + '" onclick="setCorridor(\'' + k + '\')">' + data.corridors[k].label[lang] + '</button>';
    });
    html += '<button class="chip goldchip" onclick="openGold()">' + t('gold') + '</button>';
    html += '<button class="chip' + (showCny ? ' active' : '') + '" onclick="toggleCny()">' + t('cny') + '</button>';
    html += '<button class="chip sukuk" onclick="openModal(\'sukukModal\')">' + t('sukuk') + '</button>';
    $('chips').innerHTML = html;
  }

  function buildMethodChips() {
    var pays = data.payoutMethods.filter(function (p) {
      if (p === 'wave') return corridor === 'EUR';
      return true;
    });
    $('payoutChips').innerHTML = pays.map(function (p) {
      return '<button class="chip' + (p === payout ? ' active' : '') + '" onclick="setPayout(\'' + p + '\')">' + t(p) + '</button>';
    }).join('');
    $('paymentChips').innerHTML = cor().paymentMethods.map(function (p) {
      return '<button class="chip' + (p === payment ? ' active' : '') + '" onclick="setPayment(\'' + p + '\')">' + payLabel(p) + '</button>';
    }).join('');
  }

  window.setCorridor = function (k) {
    corridor = k;
    payout = cor().defaultPayout;
    payment = cor().defaultPayment;
    $('curSym').textContent = cor().symbol;
    var phone = $('waitlistPhone');
    if (phone) phone.placeholder = corridor === 'USD' ? '+1 555 123 4567' : '+33 6 12 34 56 78';
    buildChips();
    buildMethodChips();
    $('quick').innerHTML = [50, 100, 200, 500].map(function (v) {
      return '<button onclick="setAmount(' + v + ')">' + cor().symbol + ' ' + v + '</button>';
    }).join('');
    render();
    loadHistory();
  };

  window.toggleCny = function () {
    showCny = !showCny;
    buildChips();
    render();
  };

  window.setPayout = function (p) { payout = p; buildMethodChips(); render(); };
  window.setPayment = function (p) { payment = p; buildMethodChips(); render(); };
  window.setLang = setLang;

  window.setMode = function (m) {
    mode = m;
    $('segSend').classList.toggle('active', m === 'send');
    $('segRecv').classList.toggle('active', m === 'recv');
    $('panelSend').classList.toggle('hidden', m !== 'send');
    $('panelRecv').classList.toggle('hidden', m !== 'recv');
    render();
  };

  window.setAmount = function (v, fromSlider) {
    var parsed = parseInt(v, 10);
    if (!isFinite(parsed)) {
      $('amountNotice').textContent = t('amountInvalid');
      return;
    }
    amount = parsed;
    if (!fromSlider) $('amountInput').value = parsed;
    if (parsed >= 10 && parsed <= 1000) {
      $('slider').value = parsed;
      $('slider').style.setProperty('--fill', ((parsed - 10) / 990 * 100) + '%');
      $('amountNotice').textContent = (parsed === 100 || parsed === 500) ? '' : t('sampledOnly');
    } else {
      $('amountNotice').textContent = t('amountRange');
    }
    render();
  };

  function feeText(q) {
    if (q.feeUnverified || q.fee == null) return t('feeUnknown');
    var place = q.feePlacement === 'deducted' ? t('feeDeducted') : t('feeOnTop');
    return fmt(q.fee, 2) + ' ' + cor().symbol + ' · ' + place;
  }

  function cardHtml(q, i, rows, mid) {
    var eaten = Math.round(mid - q.receive);
    if (!eaten) eaten = 0;
    var vsLabel = eaten > 0 ? ('−' + fmt(eaten) + ' FCFA') : (eaten < 0 ? ('+' + fmt(-eaten) + ' FCFA') : '0 FCFA');
    var hi = rows[0].receive, lo = rows[rows.length - 1].receive;
    var width = (hi === lo) ? 100 : Math.max(14, Math.round((q.receive - lo) / (hi - lo) * 86) + 14);
    var known = rows.filter(function (row) { return row.senderPays != null; });
    var worstId = known.length ? known[known.length - 1].id : null;
    var cls = i === 0 ? 'op best' : (q.id === worstId && known.length > 1 ? 'op worst' : 'op');
    var tag = i === 0 ? '<span class="tag tag-best">' + t('best') + '</span>'
      : (q.id === worstId && known.length > 1 ? '<span class="tag tag-worst">' + t('worst') + '</span>' : '');
    var fill = i === 0 ? 'var(--acid)' : (q.id === worstId ? 'var(--red)' : 'var(--green)');
    var pays = q.senderPays == null ? t('senderUnknown') : (t('senderPays') + ' ' + fmt(q.senderPays, 2) + ' ' + cor().symbol);
    var cta = q.dataOnly || !q.url ? '<p class="op-note" style="margin-top:11px">' + t('dataOnly') + '</p>'
      : '<a class="cta" href="' + q.url + '" target="_blank" rel="noopener">' + t('sendCta') + '</a>';
    var estimateTag = q.estimated ? ' · ' + t('estimate') : '';
    var provider = (data.providers || []).find(function (p) { return p.id === q.id; });
    var staleTag = (data.stale || (provider && provider.stale)) ? ' · ' + t('staleTag') : '';
    return '<div class="' + cls + '">'
      + '<div class="op-top">'
      + '<span class="op-logo" style="background:' + q.color + ';color:' + q.textColor + '">' + q.mark + '</span>'
      + '<div><div class="op-name">' + q.name + '</div><div class="op-note">' + feeText(q) + estimateTag + staleTag + '</div></div>'
      + tag
      + '</div>'
      + '<div class="op-fcfa">' + fmt(q.receive) + ' <span style="font-size:13px">FCFA</span>' + (q.estimated ? ' <span style="font-size:12px">' + t('estimate') + '</span>' : '') + '</div>'
      + '<div class="op-feebar"><div class="op-fill" style="width:' + width + '%;background:' + fill + '"></div></div>'
      + '<div class="op-fee"><span>' + pays + '</span><span>' + t('vsMarket') + ': <b>' + vsLabel + '</b></span></div>'
      + cta
      + '</div>';
  }

  function render() {
    if (!data) return;
    var mid = calc.midMarketReceive(data, corridor, amount, data.midMarket.USD);
    var unit = corridor === 'EUR' ? data.midMarket.EUR : (liveUsd || data.midMarket.USD);
    $('liveRate').textContent = corridor === 'EUR'
      ? t('rateFixed')
      : t('rateUsd') + ' ' + unit.toFixed(2) + ' FCFA · ' + t('mid');
    $('liveFcfaEquiv').textContent = '≈ ' + fmt(mid) + ' FCFA';
    $('verifiedDate').textContent = t('verifiedOn') + ' ' + (data.checkedAtLabel || data.verifiedAtLabel)[lang];
    if ($('staleNotice')) $('staleNotice').textContent = data.stale ? t('staleNotice') : '';
    $('faqRateAnswer').textContent = corridor === 'EUR' ? t('faq5aEur') : t('faq5aUsd');

    if (mode === 'recv') {
      var tgt = parseInt($('fcfaTarget').value, 10) || 0;
      if (tgt > 0) {
        var solved = calc.solveSendAmount(data, { corridor: corridor, targetReceive: tgt, payout: payout, payment: payment });
        $('fcfaOut').textContent = solved && solved.quote
          ? t('recvOut') + ' ' + cor().symbol + ' ' + fmt(solved.amount) + ' ' + t('via') + ' ' + solved.quote.name + ' ' + t('soTheyGet')
          : '—';
      } else {
        $('fcfaOut').textContent = '—';
      }
    }

    var inRange = amount >= 10 && amount <= 1000;
    var rows = inRange ? calc.rankQuotes(data, { corridor: corridor, amount: amount, payout: payout, payment: payment }) : [];
    var unavailable = inRange ? calc.unavailableQuotes(data, { corridor: corridor, amount: amount, payout: payout, payment: payment }) : [];
    if (!inRange) {
      $('cards').innerHTML = '<p class="op-note">' + t('amountRange') + '</p>';
    } else if (!rows.length) {
      $('cards').innerHTML = '<p class="op-note">' + t('unavailable') + '</p>';
    } else {
      $('cards').innerHTML = rows.map(function (q, i) { return cardHtml(q, i, rows, mid); }).join('');
    }
    if (unavailable.length) {
      $('cards').innerHTML += unavailable.map(function (q) {
        var why = q.reason === 'over_max'
          ? t('providerMax') + ' ' + q.maxAmount + ' ' + cor().symbol
          : t('unavailable');
        return '<div class="op unverified"><div class="op-top"><div><div class="op-name">' + q.name + '</div><div class="op-note">' + why + '</div></div></div></div>';
      }).join('');
    }

    var spread = 0;
    var knownCost = rows.filter(function (row) { return row.senderPays != null; });
    if (knownCost.length > 1) {
      spread = Math.round((knownCost[knownCost.length - 1].senderPays - knownCost[0].senderPays) * data.midMarket[corridor === 'EUR' ? 'EUR' : 'USD']);
    } else if (rows.length > 1) {
      spread = rows[0].receive - rows[rows.length - 1].receive;
    }
    $('wuLostAmount').textContent = fmt(spread);
    $('wuOutcome').textContent = t('spreadLead');
    $('sovNum').textContent = inRange ? (fmt(spread) + ' FCFA') : '—';
    if (!inRange) {
      $('sovText').textContent = t('amountRange');
    } else if (rows.length > 1) {
      var lastKnown = knownCost.length ? knownCost[knownCost.length - 1] : rows[rows.length - 1];
      $('sovText').textContent = t('savedLead') + ' ' + rows[0].name + ' / ' + lastKnown.name + '.';
    } else {
      $('sovText').textContent = t('savedLead');
    }

    var promos = inRange ? calc.promoQuotes(data, { corridor: corridor, amount: amount, payout: payout, payment: payment }) : [];
    $('promoCards').innerHTML = !inRange ? '<p class="op-note">' + t('amountRange') + '</p>' : (promos.length ? promos.map(function (q) {
      var label = q.promo && q.promo.label ? q.promo.label[lang] : '';
      var pays = q.senderPays == null ? t('feeUnknown') : fmt(q.senderPays, 2) + ' ' + cor().symbol;
      return '<div class="op"><div class="op-top"><span class="op-logo" style="background:' + q.color + ';color:' + q.textColor + '">' + q.mark + '</span>'
        + '<div><div class="op-name">' + q.name + '</div><div class="op-note">' + label + '</div></div></div>'
        + '<div class="op-fcfa">' + fmt(q.receive) + ' <span style="font-size:13px">FCFA</span></div>'
        + '<div class="op-fee"><span>' + t('promoFee') + ' ' + pays + '</span></div></div>';
    }).join('') : '<p class="op-note">—</p>');

    var unverified = calc.unverifiedFor(data, corridor);
    $('unverifiedCards').innerHTML = unverified.map(function (u) {
      return '<div class="op unverified"><div class="op-top"><div><div class="op-name">' + u.name + '</div>'
        + '<div class="op-note">' + u.reason[lang] + '</div></div>'
        + '<span class="tag tag-worst">' + (lang === 'fr' ? 'NON VÉRIFIÉ' : 'UNVERIFIED') + '</span></div></div>';
    }).join('');

    $('chartWrap').classList.toggle('hidden', corridor === 'EUR' || showCny);
    $('fixedWrap').classList.toggle('hidden', corridor !== 'EUR' || showCny);
    if ($('cnyWrap')) {
      $('cnyWrap').classList.toggle('hidden', !showCny);
      if (showCny && $('cnyBig')) {
        var cnyCost = corridor === 'EUR' ? amount * liveCny : amount * (liveUsd || data.midMarket.USD) / data.midMarket.EUR * liveCny;
        $('cnyBig').textContent = fmt(amount * (corridor === 'EUR' ? data.midMarket.EUR : (liveUsd || data.midMarket.USD))) + ' FCFA · ≈ ¥' + fmt(cnyCost);
      }
    }
  }

  async function loadRates() {
    try {
      var res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json', { cache: 'no-store' });
      var d = await res.json();
      if (d.eur && d.eur.usd) liveUsd = data.midMarket.EUR / d.eur.usd;
      if (d.eur && d.eur.cny) liveCny = d.eur.cny;
      if (d.eur && d.eur.xau) { goldGram = (1 / d.eur.xau) * data.midMarket.EUR / 31.1035; goldCalc(); }
      lastSync = Date.now();
      render();
      syncLabel();
    } catch (e) {}
  }

  function syncLabel() {
    if (!lastSync) return;
    var m = Math.round((Date.now() - lastSync) / 60000);
    $('lastSync').textContent = m < 1 ? (lang === 'fr' ? 'marché: à l\'instant' : 'market: just now') : ((lang === 'fr' ? 'marché: il y a ' : 'market: ') + m + ' min');
  }

  async function fetchDay(offset) {
    try {
      var d = new Date(); d.setDate(d.getDate() - offset);
      var res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@' + d.toISOString().slice(0, 10) + '/v1/currencies/eur.json');
      if (!res.ok) return null;
      return await res.json();
    } catch (e) { return null; }
  }

  async function loadHistory() {
    if (!data) return;
    var showChart = corridor !== 'EUR' && !showCny;
    $('chartWrap').classList.toggle('hidden', !showChart);
    $('fixedWrap').classList.toggle('hidden', corridor !== 'EUR' || showCny);
    if ($('cnyWrap')) $('cnyWrap').classList.toggle('hidden', !showCny);
    if (!showChart) return;
    var live = liveUsd || data.midMarket.USD;
    drawSpark([live * 0.998, live]);
    try {
      var vals = [];
      var prev = null;
      for (var i = 6; i >= 1; i--) {
        var j = await fetchDay(i);
        var v = (j && j.eur && j.eur.usd) ? data.midMarket.EUR / j.eur.usd : null;
        if (!v || !isFinite(v)) v = prev || live;
        vals.push(v); prev = v;
      }
      vals.push(live);
      drawSpark(vals);
    } catch (e) {}
  }

  function drawSpark(vals) {
    var W = 320, H = 96, P = 8;
    var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals);
    function x(i) { return P + i / (vals.length - 1) * (W - 2 * P); }
    function y(v) { return H - P - ((v - lo) / (hi - lo || 1)) * (H - 2 * P); }
    var pts = vals.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ');
    var now = vals[vals.length - 1];
    var iMin = 0, iMax = 0;
    vals.forEach(function (v, i) { if (v < vals[iMin]) iMin = i; if (v > vals[iMax]) iMax = i; });
    var grid = [0.25, 0.5, 0.75].map(function (f) {
      var gy = (H - P) - f * (H - 2 * P);
      return '<line x1="' + P + '" y1="' + gy + '" x2="' + (W - P) + '" y2="' + gy + '" stroke="#12160f" stroke-width="0.6" stroke-dasharray="3,4" opacity="0.25"/>';
    }).join('');
    $('spark').innerHTML = grid
      + '<line x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '" stroke="#12160f" stroke-width="2"/>'
      + '<polyline points="' + pts + '" fill="none" stroke="#0d6e45" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<circle cx="' + x(iMin) + '" cy="' + y(vals[iMin]) + '" r="4" fill="#d43d2a" stroke="#12160f" stroke-width="2"/>'
      + '<circle cx="' + x(iMax) + '" cy="' + y(vals[iMax]) + '" r="4" fill="#f0c96a" stroke="#12160f" stroke-width="2"/>'
      + '<circle cx="' + x(vals.length - 1) + '" cy="' + y(now) + '" r="5" fill="#10b981" stroke="#12160f" stroke-width="2"/>';
    $('chMin').textContent = 'min ' + lo.toFixed(1);
    $('chMax').textContent = 'max ' + hi.toFixed(1);
    $('chNow').textContent = '1 USD = ' + now.toFixed(1) + ' FCFA · 7j';
  }

  window.setKarat = function (k) {
    karat = k;
    [18, 22, 24].forEach(function (kk) { $('k' + kk).classList.toggle('active', kk === k); });
    goldCalc();
  };
  window.goldCalc = goldCalc;
  function goldCalc() {
    if (!goldGram) return;
    var g = parseFloat($('goldGrams').value) || 10;
    var purity = karat === 18 ? 0.75 : (karat === 22 ? 0.916 : 1);
    var fcfa = Math.round(g * goldGram * purity);
    $('goldRes').textContent = fmt(fcfa) + ' FCFA';
    $('goldSub').textContent = g + 'g · ' + karat + 'k · ≈ €' + fmt(fcfa / data.midMarket.EUR);
  }

  window.openModal = function (id) { $(id).classList.add('open'); document.body.style.overflow = 'hidden'; };
  window.closeModal = function (id) { $(id).classList.remove('open'); document.body.style.overflow = ''; };
  window.openGold = function () { openModal('goldModal'); if (!goldGram) loadRates(); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') document.querySelectorAll('.modal-bg.open').forEach(function (m) { closeModal(m.id); });
  });

  function buildPoll() {
    var voted = null;
    try { voted = sessionStorage.getItem('tg_vote'); } catch (e) {}
    if (voted) return showPoll(voted);
    $('pollOpts').innerHTML = Object.keys(POLL).map(function (k) {
      return '<button class="poll-btn" data-key="' + k + '" onclick="vote(\'' + k + '\')">' + POLL_L[lang][k] + '</button>';
    }).join('');
  }
  window.vote = function (k) {
    POLL[k]++;
    try { sessionStorage.setItem('tg_vote', k); } catch (e) {}
    showPoll(k);
  };
  function showPoll(voted) {
    $('pollOpts').classList.add('hidden');
    var res = $('pollRes'); res.classList.remove('hidden');
    var total = Object.keys(POLL).reduce(function (a, b) { return a + POLL[b]; }, 0);
    res.innerHTML = Object.keys(POLL).sort(function (a, b) { return POLL[b] - POLL[a]; }).map(function (k) {
      var pct = Math.round(POLL[k] / total * 100);
      return '<div class="mono" style="font-size:11.5px;display:flex;justify-content:space-between;margin-bottom:4px;color:' + (k === voted ? 'var(--green)' : 'var(--ink)') + ';font-weight:' + (k === voted ? '700' : '400') + '"><span>' + POLL_L[lang][k] + '</span><span>' + pct + '%</span></div>'
        + '<div class="pbar"><div class="pfill" style="width:' + pct + '%;background:' + (k === voted ? 'var(--green)' : '#9aa79b') + '"></div></div>';
    }).join('');
  }

  var FEE_ALERT_URL = 'https://script.google.com/macros/s/AKfycbwipiXPpoXNHE1ICDpXT8JBcQUdpNHdLhn50Nc34-vegkWv7aG6AYk2P_XEsxwp4-k/exec';
  window.setRange = function (r) {
    range = r;
    document.querySelectorAll('.rng').forEach(function (b) { b.classList.toggle('active', b.dataset.r === r); });
    loadHistory();
  };

  window.submitFeeAlert = function (e, sfx) {
    if (e) e.preventDefault();
    sfx = sfx || '';
    var form = sfx === 'Modal' ? $('waitlistFormModal') : $('feeAlertForm');
    var btn = sfx === 'Modal' ? form.querySelector('button') : $('feeAlertBtn');
    var okMsg = sfx === 'Modal' ? $('waitlistOkModal') : $('feeAlertOk');
    var errMsg = sfx === 'Modal' ? null : $('feeAlertErr');
    btn.disabled = true;
    btn.textContent = lang === 'fr' ? 'Chargement...' : 'Loading...';
    if (errMsg) errMsg.style.display = 'none';
    var formData = new FormData(form);
    formData.set('lang', lang);
    fetch(FEE_ALERT_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(formData) }).then(function () {
      form.style.display = 'none';
      okMsg.style.display = 'block';
    }).catch(function () {
      if (errMsg) errMsg.style.display = 'block';
      btn.disabled = false;
      btn.textContent = sfx === 'Modal' ? 'Rejoindre' : t('alertBtn');
    });
  };

  window.calcPiSpi = function () {
    var input = $('pispiInput');
    var amountFcfa = parseFloat(input.value) || 0;
    var transferFee = 0, withdrawalFee = 0;
    if (amountFcfa > 8000) {
      transferFee = amountFcfa * 0.008;
      withdrawalFee = Math.min(amountFcfa * 0.01, 5000);
    }
    var totalFees = transferFee + withdrawalFee;
    $('pispiFeeTrans').textContent = '- ' + fmt(transferFee) + ' FCFA';
    $('pispiFeeWithdraw').textContent = '- ' + fmt(withdrawalFee) + ' FCFA';
    $('pispiFees').textContent = '- ' + fmt(totalFees) + ' FCFA';
    $('pispiNet').textContent = fmt(amountFcfa - totalFees) + ' FCFA';
  };

  window.render = render;

  async function init() {
    try { lang = localStorage.getItem('tg_lang') || 'fr'; } catch (e) {}
    var res = await fetch('./data/providers.json', { cache: 'no-store' });
    data = await res.json();
    liveUsd = data.midMarket.USD;
    $('yr').textContent = new Date().getFullYear();
    var q = null;
    try {
      q = new URLSearchParams(location.search);
      if (q.get('corridor') && data.corridors[q.get('corridor')]) corridor = q.get('corridor');
      if (q.get('lang') === 'en' || q.get('lang') === 'fr') lang = q.get('lang');
      if (q.get('amount')) amount = parseInt(q.get('amount'), 10) || 100;
    } catch (e) {}
    payout = data.corridors[corridor].defaultPayout;
    payment = data.corridors[corridor].defaultPayment;
    try {
      if (q && q.get('payout')) payout = q.get('payout');
      if (q && q.get('payment')) payment = q.get('payment');
    } catch (e) {}
    applyI18n();
    buildChips();
    buildMethodChips();
    $('curSym').textContent = cor().symbol;
    $('quick').innerHTML = [50, 100, 200, 500].map(function (v) {
      return '<button onclick="setAmount(' + v + ')">' + cor().symbol + ' ' + v + '</button>';
    }).join('');
    setAmount(amount);
    loadRates();
    loadHistory();
    setInterval(loadRates, 5 * 60 * 1000);
    setInterval(syncLabel, 60 * 1000);
    calcPiSpi();
  }

  init();
})();
