#!/usr/bin/env python3
"""Refresh public provider quotes into data/providers.json.

No API keys. A failed or implausible fetch leaves the previous quote and
timestamp in place and marks that provider stale. The site-wide check time
advances only when every refreshable provider succeeds.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import urllib.error
import urllib.request
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "providers.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
ET = ZoneInfo("America/New_York")
MONTHS_FR = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"]


def fetch(url: str, data: bytes | None = None, headers: dict | None = None) -> tuple[int, str]:
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=25) as res:
            return res.status, res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace") if e.fp else ""
        return e.code, body
    except Exception as e:
        return 0, str(e)


def now_utc() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def labels_for(dt: datetime) -> dict:
    local = dt.astimezone(ET)
    hour = local.strftime("%I").lstrip("0") or "12"
    minute = local.strftime("%M")
    ampm = local.strftime("%p")
    return {
        "fr": f"{local.day} {MONTHS_FR[local.month - 1]} {local.year}, {local.strftime('%H:%M')} ET",
        "en": f"{local.strftime('%b')} {local.day}, {local.year}, {hour}:{minute} {ampm} ET",
    }


def plausible_rate(corridor: str, rate: float) -> bool:
    if corridor == "USD":
        return 400 <= rate <= 750
    if corridor == "EUR":
        return 600 <= rate <= 700
    return False


def plausible_receive(amount: float, receive: float, rate: float | None) -> bool:
    if receive <= 0:
        return False
    if rate and rate > 0:
        expected = amount * rate
        return abs(receive - expected) / expected <= 0.03
    return True


def plausible_fee(fee: float, amount: float) -> bool:
    return 0 <= fee <= max(40.0, amount * 0.2)


def provider_by_id(snapshot: dict, pid: str) -> dict:
    return next(p for p in snapshot["providers"] if p["id"] == pid)


def mark_stale(provider: dict, log: list[str], reason: str) -> None:
    provider["stale"] = True
    log.append(f"{provider['id']}: stale ({reason})")


def mark_fresh(provider: dict, checked_at: str) -> None:
    provider["stale"] = False
    provider["checkedAt"] = checked_at


def refresh_mid_market(snapshot: dict, log: list[str]) -> bool:
    status, body = fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json")
    if status != 200:
        log.append(f"mid-market fetch failed ({status}); keeping previous FX timestamp")
        return False
    payload = json.loads(body)
    xof = (payload.get("usd") or {}).get("xof")
    if not xof or not (400 <= float(xof) <= 800):
        log.append("mid-market USD/FCFA implausible; keeping previous FX")
        return False
    snapshot["midMarket"]["USD"] = float(xof)
    snapshot["midMarket"]["EUR"] = 655.957
    snapshot["midMarket"]["date"] = payload.get("date") or snapshot["midMarket"]["date"]
    log.append(f"mid-market {snapshot['midMarket']['date']}: USD {snapshot['midMarket']['USD']}")
    return True


def refresh_sendwave(snapshot: dict, log: list[str], checked_at: str) -> bool:
    provider = provider_by_id(snapshot, "sendwave")
    draft = deepcopy(provider)
    pairs = [("USD", "us", "USD"), ("EUR", "fr", "EUR")]
    try:
        for corridor, country, currency in pairs:
            for amount in (100, 500):
                url = (
                    "https://www.sendwave.com/api/pricing/public?"
                    f"amount={amount}&amountType=SEND&receiveCountryIso2=sn&receiveCurrency=XOF"
                    f"&sendCountryIso2={country}&sendCurrency={currency}"
                )
                status, body = fetch(url)
                if status != 200:
                    raise ValueError(f"HTTP {status}")
                quote = json.loads(body)
                rate = float(quote["baseExchangeRate"])
                fee = float(quote["baseFeeAmount"])
                receive = int(float(quote["receiveAmount"]))
                if not plausible_rate(corridor, rate) or not plausible_receive(amount, receive, rate) or not plausible_fee(fee, amount):
                    raise ValueError(f"implausible {corridor} {amount}")
                std = draft["quotes"][corridor]["standard"]
                std["rate"] = rate
                std["fee"] = fee
                std["receive"][str(amount)] = receive
                promo = draft["quotes"][corridor].get("promo")
                if promo:
                    promo["receive"][str(amount)] = receive
                    promo["baseFee"] = fee
                log.append(f"Sendwave {corridor} {amount}: receive {receive} fee {fee}")
        provider.clear()
        provider.update(draft)
        mark_fresh(provider, checked_at)
        return True
    except Exception as e:
        mark_stale(provider, log, str(e))
        return False


def refresh_orange_money(snapshot: dict, log: list[str], checked_at: str) -> bool:
    provider = provider_by_id(snapshot, "om")
    draft = deepcopy(provider)
    std = draft["quotes"]["EUR"]["standard"]
    try:
        for amount in (100, 500):
            status, body = fetch(
                f"https://orangemoney.fr/wp-admin/admin-ajax.php?action=compute_transfer_fee&code=SEN&amount={amount}"
            )
            if status != 200:
                raise ValueError(f"HTTP {status}")
            payload = json.loads(body)
            if not payload.get("success"):
                raise ValueError("unsuccessful calculator response")
            info = payload["data"]
            rate = float(info["rate"])
            fee = float(info["fee"])
            receive = round(amount * rate, 1)
            if not plausible_rate("EUR", rate) or not plausible_fee(fee, amount):
                raise ValueError(f"implausible EUR {amount}")
            std["rate"] = rate
            std["receive"][str(amount)] = receive
            if amount == 100:
                std["feeBands"][0]["fee"] = fee
            else:
                std["feeBands"][1]["fee"] = fee
            log.append(f"Orange Money EUR {amount}: rate {rate} fee {fee} receive {receive}")
        provider.clear()
        provider.update(draft)
        mark_fresh(provider, checked_at)
        return True
    except Exception as e:
        mark_stale(provider, log, str(e))
        return False


def scrape_rate(url: str, pattern: str) -> float | None:
    status, body = fetch(url)
    if status != 200:
        return None
    match = re.search(pattern, body)
    if not match:
        return None
    return float(match.group(1).replace(",", ".").replace(" ", ""))


def refresh_lemfi(snapshot: dict, log: list[str], checked_at: str) -> bool:
    provider = provider_by_id(snapshot, "lemfi")
    usd = scrape_rate(
        "https://lemfi.com/en-us/international-money-transfer/senegal",
        r"1 USD =[^0-9]*([0-9]+(?:[.,][0-9]+)?)",
    )
    eur = scrape_rate(
        "https://lemfi.com/fr-fr/international-money-transfer/senegal",
        r"1 EUR =[^0-9]*([0-9]+(?:[.,][0-9]+)?)",
    )
    if not usd or not eur or not plausible_rate("USD", usd) or not plausible_rate("EUR", eur):
        mark_stale(provider, log, "rate missing or implausible")
        return False
    for corridor, rate in (("USD", usd), ("EUR", eur)):
        std = provider["quotes"][corridor]["standard"]
        std["rate"] = rate
        std["receive"]["100"] = round(100 * rate)
        std["receive"]["500"] = round(500 * rate)
        log.append(f"LemFi {corridor} rate {rate}")
    mark_fresh(provider, checked_at)
    return True


def chrome_dump(url: str) -> str | None:
    chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium")
    if not chrome:
        return None
    try:
        out = subprocess.check_output(
            [chrome, "--headless=new", "--disable-gpu", "--no-sandbox", "--virtual-time-budget=8000", "--dump-dom", url],
            stderr=subprocess.DEVNULL,
            timeout=30,
        )
        return out.decode("utf-8", "replace")
    except Exception:
        return None


def refresh_remitly(snapshot: dict, log: list[str], checked_at: str) -> bool:
    provider = provider_by_id(snapshot, "remitly")
    html = chrome_dump("https://www.remitly.com/us/en/money-transfer/send-money-to-senegal")
    if not html:
        status, html = fetch("https://www.remitly.com/us/en/money-transfer/send-money-to-senegal")
        if status != 200:
            html = ""
    everyday = None
    welcome = None
    if html:
        m = re.search(r"Standard rate 1 USD = ([0-9]+(?:\.[0-9]+)?)", html)
        if m:
            everyday = float(m.group(1))
        m = re.search(r"Welcome rate[\s\S]{0,80}1 USD = ([0-9]+(?:\.[0-9]+)?)", html)
        if not m:
            m = re.search(r"1 USD = ([0-9]+(?:\.[0-9]+)?)", html)
        if m:
            welcome = float(m.group(1))
    eur = scrape_rate(
        "https://www.remitly.com/fr/fr/money-transfer/send-money-to-senegal",
        r"1 EUR = ([0-9]+(?:[.,][0-9]+)?)",
    )
    if not everyday or not plausible_rate("USD", everyday):
        mark_stale(provider, log, "everyday USD rate missing or implausible")
        return False
    std = provider["quotes"]["USD"]["standard"]
    std["rate"] = everyday
    std["receive"]["100"] = round(100 * everyday)
    std["receive"]["500"] = round(500 * everyday)
    log.append(f"Remitly USD everyday {everyday}")
    if welcome and plausible_rate("USD", welcome) and welcome >= everyday:
        promo = provider["quotes"]["USD"]["promo"]
        promo["rate"] = welcome
        promo["receive"]["100"] = round(100 * welcome)
        promo["receive"]["500"] = round(500 * welcome)
        log.append(f"Remitly USD welcome {welcome}")
    if eur and plausible_rate("EUR", eur):
        std_eur = provider["quotes"]["EUR"]["standard"]
        std_eur["rate"] = eur
        std_eur["receive"]["100"] = round(100 * eur)
        std_eur["receive"]["500"] = round(500 * eur)
        promo = provider["quotes"]["EUR"]["promo"]
        promo["rate"] = eur
        promo["receive"] = dict(std_eur["receive"])
        log.append(f"Remitly EUR rate {eur}")
    else:
        mark_stale(provider, log, "EUR rate missing or implausible")
        return False
    mark_fresh(provider, checked_at)
    return True


WU_PAY = {
    "AC": "bank",
    "DC": "debit",
    "AP": "apple_pay",
    "AD": "apple_pay",
    "GP": "google_pay",
    "CC": "credit",
}
WU_PAYOUT = {"800": "mobile", "000": "cash", "500": "bank", "801": "wave"}


def fetch_wu_catalog(country: str, currency: str, amount: int) -> dict | None:
    payload = {
        "header_request": {"version": "0.5", "request_type": "PRICECATALOG"},
        "sender": {
            "client": "WUCOM",
            "channel": "WWEB",
            "funds_in": "*",
            "curr_iso3": currency,
            "cty_iso2": country,
            "cty_iso2_ext": country,
            "send_amount": str(amount),
        },
        "receiver": {"curr_iso3": "XOF", "cty_iso2": "SN", "cty_iso2_ext": "SN"},
    }
    status, body = fetch(
        "https://www.westernunion.com/wuconnect/prices/catalog",
        data=json.dumps(payload).encode(),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Origin": "https://www.westernunion.com",
            "Referer": "https://www.westernunion.com/",
        },
    )
    if status != 200:
        return None
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        return None


def refresh_western_union(snapshot: dict, log: list[str], checked_at: str) -> bool:
    provider = provider_by_id(snapshot, "wu")
    draft = deepcopy(provider)
    corridors = [("USD", "US", "USD"), ("EUR", "FR", "EUR")]
    try:
        for corridor, country, currency in corridors:
            for amount in (100, 500):
                catalog = fetch_wu_catalog(country, currency, amount)
                if not catalog or catalog.get("response_status", {}).get("code") != "P0000":
                    raise ValueError(f"catalog unavailable for {corridor} {amount}")
                seen = set()
                for group in catalog.get("services_groups") or []:
                    payout = WU_PAYOUT.get(str(group.get("service")))
                    if not payout or payout not in draft["quotes"][corridor]["payouts"]:
                        continue
                    pays = group.get("pay_groups") or []
                    if not pays:
                        continue
                    receive = int(float(pays[0]["receive_amount"]))
                    rate = float(pays[0]["fx_rate"])
                    if not plausible_rate(corridor, rate) or not plausible_receive(amount, receive, rate):
                        raise ValueError(f"implausible {corridor} {payout} {amount}")
                    slot = draft["quotes"][corridor]["payouts"][payout]
                    slot["receive"][str(amount)] = receive
                    if isinstance(slot.get("rateHint"), dict):
                        slot["rateHint"][str(amount)] = rate
                    else:
                        slot["rateHint"] = rate
                    for pay in pays:
                        method = WU_PAY.get(pay.get("fund_in"))
                        if not method:
                            continue
                        fee = float(pay.get("gross_fee") or 0)
                        if not plausible_fee(fee, amount):
                            raise ValueError(f"implausible fee {fee}")
                        fees = slot.setdefault("fees", {})
                        if corridor == "EUR":
                            fees.setdefault("debit", {})[str(amount)] = fee
                            fees.setdefault("bank", {})[str(amount)] = fee
                        else:
                            fees.setdefault(method, {})[str(amount)] = fee
                    seen.add(payout)
                needed = set(draft["quotes"][corridor]["payouts"])
                if not needed.issubset(seen):
                    raise ValueError(f"missing payouts {needed - seen}")
                log.append(f"Western Union {corridor} {amount}: payouts {sorted(seen)}")
        provider.clear()
        provider.update(draft)
        mark_fresh(provider, checked_at)
        return True
    except Exception as e:
        mark_stale(provider, log, str(e))
        return False


def apply_refresh(snapshot: dict, checked_at: datetime | None = None) -> tuple[dict, list[str], bool]:
    checked_at = checked_at or now_utc()
    stamp = checked_at.isoformat().replace("+00:00", "Z")
    log: list[str] = []
    results = [
        refresh_mid_market(snapshot, log),
        refresh_sendwave(snapshot, log, stamp),
        refresh_orange_money(snapshot, log, stamp),
        refresh_lemfi(snapshot, log, stamp),
        refresh_remitly(snapshot, log, stamp),
        refresh_western_union(snapshot, log, stamp),
    ]
    snapshot["lastAttemptAt"] = stamp
    all_ok = all(results)
    snapshot["stale"] = not all_ok
    if all_ok:
        snapshot["checkedAt"] = stamp
        snapshot["verifiedAt"] = checked_at.date().isoformat()
        snapshot["checkedAtLabel"] = labels_for(checked_at)
        snapshot["verifiedAtLabel"] = snapshot["checkedAtLabel"]
        log.append(f"all refreshable providers updated at {stamp}")
    else:
        log.append("partial or failed refresh; previous site-wide timestamp kept")
    return snapshot, log, all_ok


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Write data/providers.json")
    args = parser.parse_args()

    snapshot = json.loads(DATA_PATH.read_text())
    snapshot, log, all_ok = apply_refresh(snapshot)
    print("\n".join(log))
    if args.write:
        DATA_PATH.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n")
        print(f"wrote {DATA_PATH}")
    else:
        print("dry-run: pass --write to update data/providers.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
