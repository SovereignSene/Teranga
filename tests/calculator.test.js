'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const calc = require('../js/calculator.js');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'providers.json'), 'utf8'));

function rank(corridor, amount, payout, payment) {
  return calc.rankQuotes(data, { corridor, amount, payout, payment });
}

function byId(rows, id) {
  return rows.find((r) => r.id === id);
}

describe('verification metadata', () => {
  it('uses the 27 Dec 2026 verification date', () => {
    assert.equal(data.verifiedAt, '2026-12-27');
    assert.equal(data.checkedAt, '2026-12-27T23:44:01Z');
    assert.equal(data.verifiedAtLabel.fr, '27 Déc 2026, 18:44 ET');
    assert.equal(data.verifiedAtLabel.en, 'Dec 27, 2026, 6:44 PM ET');
    assert.equal(data.stale, false);
  });

  it('supports only EUR and USD corridors', () => {
    assert.deepEqual(Object.keys(data.corridors).sort(), ['EUR', 'USD']);
  });
});

describe('USD $500 standard quotes, mobile money, bank pay-in', () => {
  const rows = rank('USD', 500, 'mobile', 'bank');

  it('matches verified recipient amounts', () => {
    assert.equal(byId(rows, 'wu').receive, 303455);
    assert.equal(byId(rows, 'remitly').receive, 303175);
    assert.equal(byId(rows, 'lemfi').receive, 300250);
    assert.equal(byId(rows, 'sendwave').receive, 297455);
  });

  it('adds Sendwave standard fee on top', () => {
    const sw = byId(rows, 'sendwave');
    assert.equal(sw.fee, 0.99);
    assert.equal(sw.feePlacement, 'on_top');
    assert.equal(sw.senderPays, 500.99);
  });

  it('keeps Remitly welcome rate out of standard ranking', () => {
    assert.equal(byId(rows, 'remitly').receive, 303175);
    assert.notEqual(byId(rows, 'remitly').receive, 316090);
  });

  it('does not rank unverified providers', () => {
    assert.equal(byId(rows, 'zobo'), undefined);
    assert.equal(byId(rows, 'ria'), undefined);
    assert.equal(byId(rows, 'moneygram'), undefined);
    assert.equal(byId(rows, 'om'), undefined);
  });
});

describe('USD $100 standard quotes', () => {
  const rows = rank('USD', 100, 'mobile', 'bank');
  it('matches verified recipient amounts', () => {
    assert.equal(byId(rows, 'wu').receive, 60695);
    assert.equal(byId(rows, 'remitly').receive, 60635);
    assert.equal(byId(rows, 'lemfi').receive, 60050);
    assert.equal(byId(rows, 'sendwave').receive, 59495);
  });
});

describe('USD payout and payment methods', () => {
  it('uses Western Union cash pickup receive amounts', () => {
    const rows = rank('USD', 500, 'cash', 'bank');
    assert.equal(byId(rows, 'wu').receive, 262320);
    assert.equal(byId(rows, 'wu').fee, 4.99);
    assert.equal(byId(rows, 'wu').senderPays, 504.99);
  });

  it('uses Western Union bank payout receive amounts', () => {
    const rows500 = rank('USD', 500, 'bank', 'debit');
    const rows100 = rank('USD', 100, 'bank', 'bank');
    assert.equal(byId(rows500, 'wu').receive, 261395);
    assert.equal(byId(rows100, 'wu').receive, 52200);
  });

  it('changes sender total with Western Union payment method', () => {
    const debit = byId(rank('USD', 500, 'mobile', 'debit'), 'wu');
    const credit = byId(rank('USD', 500, 'mobile', 'credit'), 'wu');
    const gpay = byId(rank('USD', 100, 'mobile', 'google_pay'), 'wu');
    assert.equal(debit.fee, 1.99);
    assert.equal(debit.senderPays, 501.99);
    assert.equal(debit.receive, 303455);
    assert.equal(credit.fee, 17.99);
    assert.equal(credit.senderPays, 517.99);
    assert.equal(gpay.fee, 4.99);
    assert.equal(gpay.senderPays, 104.99);
  });
});

describe('EUR quotes', () => {
  it('matches €500 verified receives and on-top fees', () => {
    const mobile = rank('EUR', 500, 'mobile', 'debit');
    assert.equal(byId(mobile, 'wu').receive, 327980);
    assert.equal(byId(mobile, 'wu').fee, 1.49);
    assert.equal(byId(mobile, 'wu').senderPays, 501.49);
    assert.equal(byId(mobile, 'lemfi').receive, 327980);
    assert.equal(byId(mobile, 'sendwave').receive, 327980);
    assert.equal(byId(mobile, 'om').receive, 327978.5);
    assert.equal(byId(mobile, 'om').fee, 3.79);
    assert.equal(byId(mobile, 'om').senderPays, 503.79);
    assert.equal(byId(mobile, 'remitly').receive, 327980);
  });

  it('ranks EUR €500 by total sender cost when receives are nearly identical', () => {
    const mobile = rank('EUR', 500, 'mobile', 'debit');
    const known = mobile.filter((row) => row.senderPays != null);
    assert.equal(known[0].id, 'lemfi');
    assert.equal(known[0].senderPays, 500);
    assert.ok(known[0].senderPays < byId(mobile, 'wu').senderPays);
    assert.ok(byId(mobile, 'wu').senderPays < byId(mobile, 'om').senderPays);
    assert.equal(known[known.length - 1].id, 'om');
  });

  it('matches €100 verified receives and Western Union fee ladder', () => {
    const bank = rank('EUR', 100, 'bank', 'debit');
    const cash = rank('EUR', 100, 'cash', 'debit');
    const mobile = rank('EUR', 100, 'mobile', 'debit');
    assert.equal(byId(bank, 'wu').receive, 65600);
    assert.equal(byId(bank, 'wu').fee, 0.99);
    assert.equal(byId(cash, 'wu').fee, 2.99);
    assert.equal(byId(mobile, 'wu').fee, 1.49);
    assert.equal(byId(mobile, 'om').receive, 65595.7);
    assert.equal(byId(mobile, 'om').fee, 2.49);
    assert.equal(byId(mobile, 'om').senderPays, 102.49);
    assert.equal(byId(mobile, 'lemfi').receive, 65596);
    assert.equal(byId(mobile, 'remitly').receive, 65596);
  });

  it('does not deduct Western Union EUR fees from principal', () => {
    const wu = byId(rank('EUR', 500, 'cash', 'debit'), 'wu');
    assert.equal(wu.receive, 327980);
    assert.equal(wu.fee, 6.99);
    assert.equal(wu.senderPays, 506.99);
  });
});

describe('promos stay separate', () => {
  it('exposes Remitly welcome amounts only as promo quotes', () => {
    const promos = calc.promoQuotes(data, { corridor: 'USD', amount: 500, payout: 'mobile', payment: 'bank' });
    const remitly = promos.find((p) => p.id === 'remitly');
    assert.equal(remitly.receive, 316090);
    const hundred = calc.promoQuotes(data, { corridor: 'USD', amount: 100, payout: 'mobile', payment: 'bank' });
    assert.equal(hundred.find((p) => p.id === 'remitly').receive, 63218);
  });

  it('does not add LemFi cash bonus into the net', () => {
    const lemfi = byId(rank('USD', 500, 'mobile', 'bank'), 'lemfi');
    assert.equal(lemfi.receive, 300250);
  });
});

describe('unverified providers', () => {
  it('lists unverified USD and EUR providers without ranking them', () => {
    const usd = calc.unverifiedFor(data, 'USD').map((u) => u.id).sort();
    const eur = calc.unverifiedFor(data, 'EUR').map((u) => u.id).sort();
    assert.deepEqual(usd, ['moneygram', 'om-usd', 'ria', 'taptap', 'zobo']);
    assert.deepEqual(eur, ['taptap', 'wave', 'zobo']);
  });

  it('keeps Taptap Send data-only', () => {
    const taptap = data.unverified.find((u) => u.id === 'taptap');
    assert.equal(taptap.dataOnly, true);
  });
});

describe('estimates and amount limits', () => {
  it('marks sampled amounts as exact and other amounts as estimates', () => {
    assert.equal(byId(rank('USD', 500, 'mobile', 'bank'), 'wu').estimated, false);
    assert.equal(byId(rank('USD', 200, 'mobile', 'bank'), 'wu').estimated, true);
  });

  it('keeps Orange Money unavailable above its published maximum', () => {
    const missing = calc.unavailableQuotes(data, { corridor: 'EUR', amount: 980, payout: 'mobile', payment: 'debit' });
    assert.equal(missing.some((row) => row.id === 'om' && row.reason === 'over_max'), true);
    assert.equal(byId(rank('EUR', 980, 'mobile', 'debit'), 'om'), undefined);
  });
});

describe('site copy constraints', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  it('labels currency FCFA and never XOF', () => {
    assert.equal(/\bXOF\b/.test(html), false);
    assert.match(html, /FCFA/);
  });
  it('restores the existing unrelated site sections', () => {
    assert.match(html, /Sukuk SovereignSene/);
    assert.match(html, /Yobal/);
    assert.match(html, /id="cnyWrap"/);
    assert.match(html, /id="chartWrap"/);
    assert.match(html, /id="sukukModal"/);
    assert.match(html, /C'est quoi, un Sukuk/);
    assert.match(html, /C'est quoi Yobal/);
    assert.match(html, /Arrête de financer les yachts/);
    assert.match(html, /Le paradoxe PI-SPI/);
  });
  it('does not expose internal scrape or file details in visitor copy', () => {
    const publicText = html + '\n' + JSON.stringify(data.unverified) + '\n' + (app.match(/footerManual: '[^']+'/g) || []).join('\n') + '\n' + (app.match(/unverifiedLead: '[^']+'/g) || []).join('\n');
    assert.equal(/Cloudflare|captcha|autorisation|authorization error|data\/providers\.json|sans montant inventé|no invented amount/i.test(publicText), false);
  });
  it('shows the accurate verification date', () => {
    assert.match(html, /27 Déc 2026, 18:44 ET|Dec 27, 2026, 6:44 PM ET|checkedAt/);
  });
});
