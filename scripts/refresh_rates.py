#!/usr/bin/env python3
"""Refresh public mid-market and provider quotes into data/providers.json.

No API keys. Endpoints that fail stay on the last verified snapshot.
Default is dry-run; pass --write to update the JSON file.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "providers.json"
UA = "Mozilla/5.0 (compatible; SovereignSeneRateRefresh/1.0)"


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


def refresh_mid_market(snapshot: dict, log: list[str]) -> None:
    status, body = fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json")
    if status != 200:
        log.append(f"mid-market fetch failed ({status}); keeping snapshot")
        return
    payload = json.loads(body)
    eur = payload.get("eur") or {}
    usd = eur.get("usd")
    xof = eur.get("xof")
    if usd:
        snapshot["midMarket"]["USD"] = round(655.957 / float(usd), 8)
    if xof:
        snapshot["midMarket"]["EUR"] = float(xof)
    snapshot["midMarket"]["date"] = payload.get("date") or snapshot["midMarket"]["date"]
    log.append(f"mid-market {snapshot['midMarket']['date']}: EUR {snapshot['midMarket']['EUR']} USD {snapshot['midMarket']['USD']}")


def refresh_sendwave(snapshot: dict, log: list[str]) -> None:
    provider = next(p for p in snapshot["providers"] if p["id"] == "sendwave")
    pairs = [("USD", "us", "USD"), ("EUR", "fr", "EUR")]
    for corridor, country, currency in pairs:
        for amount in (100, 500):
            url = (
                "https://www.sendwave.com/api/pricing/public?"
                f"amount={amount}&amountType=SEND&receiveCountryIso2=sn&receiveCurrency=XOF"
                f"&sendCountryIso2={country}&sendCurrency={currency}"
            )
            status, body = fetch(url)
            if status != 200:
                log.append(f"Sendwave {corridor} {amount} failed ({status})")
                continue
            quote = json.loads(body)
            std = provider["quotes"][corridor]["standard"]
            std["rate"] = float(quote["baseExchangeRate"])
            std["fee"] = float(quote["baseFeeAmount"])
            std["receive"][str(amount)] = int(float(quote["receiveAmount"]))
            promo = provider["quotes"][corridor].get("promo")
            if promo:
                promo["receive"][str(amount)] = int(float(quote["receiveAmount"]))
                promo["baseFee"] = float(quote["baseFeeAmount"])
            log.append(f"Sendwave {corridor} {amount}: receive {quote['receiveAmount']} fee {quote['baseFeeAmount']}")


def refresh_orange_money(snapshot: dict, log: list[str]) -> None:
    provider = next(p for p in snapshot["providers"] if p["id"] == "om")
    std = provider["quotes"]["EUR"]["standard"]
    for amount in (100, 500):
        status, body = fetch(
            f"https://orangemoney.fr/wp-admin/admin-ajax.php?action=compute_transfer_fee&code=SEN&amount={amount}"
        )
        if status != 200:
            log.append(f"Orange Money {amount} failed ({status})")
            continue
        payload = json.loads(body)
        if not payload.get("success"):
            log.append(f"Orange Money {amount} unsuccessful")
            continue
        info = payload["data"]
        rate = float(info["rate"])
        fee = float(info["fee"])
        std["rate"] = rate
        std["receive"][str(amount)] = round(amount * rate, 1)
        log.append(f"Orange Money EUR {amount}: rate {rate} fee {fee} receive {std['receive'][str(amount)]}")
        if amount == 100:
            std["feeBands"][0]["fee"] = fee
        else:
            std["feeBands"][1]["fee"] = fee


def scrape_rate(url: str, pattern: str) -> float | None:
    status, body = fetch(url)
    if status != 200:
        return None
    match = re.search(pattern, body)
    if not match:
        return None
    return float(match.group(1).replace(",", "."))


def refresh_lemfi(snapshot: dict, log: list[str]) -> None:
    provider = next(p for p in snapshot["providers"] if p["id"] == "lemfi")
    usd = scrape_rate("https://lemfi.com/en-us/international-money-transfer/senegal", r"1 USD =[^0-9]*([0-9]+(?:[.,][0-9]+)?)")
    eur = scrape_rate("https://lemfi.com/fr-fr/international-money-transfer/senegal", r"1 EUR =[^0-9]*([0-9]+(?:[.,][0-9]+)?)")
    if usd:
        std = provider["quotes"]["USD"]["standard"]
        std["rate"] = usd
        std["receive"]["100"] = round(100 * usd)
        std["receive"]["500"] = round(500 * usd)
        log.append(f"LemFi USD rate {usd}")
    else:
        log.append("LemFi USD rate not found; keeping snapshot")
    if eur:
        std = provider["quotes"]["EUR"]["standard"]
        std["rate"] = eur
        std["receive"]["100"] = round(100 * eur)
        std["receive"]["500"] = round(500 * eur)
        log.append(f"LemFi EUR rate {eur}")
    else:
        log.append("LemFi EUR rate not found; keeping snapshot")


def refresh_remitly(snapshot: dict, log: list[str]) -> None:
    provider = next(p for p in snapshot["providers"] if p["id"] == "remitly")
    welcome = scrape_rate(
        "https://www.remitly.com/us/en/money-transfer/send-money-to-senegal",
        r"1 USD = ([0-9]+(?:\.[0-9]+)?)",
    )
    eur = scrape_rate(
        "https://www.remitly.com/fr/fr/money-transfer/send-money-to-senegal",
        r"1 EUR = ([0-9]+(?:[.,][0-9]+)?)",
    )
    if welcome:
        promo = provider["quotes"]["USD"]["promo"]
        promo["rate"] = welcome
        promo["receive"]["100"] = round(100 * welcome)
        promo["receive"]["500"] = round(500 * welcome)
        log.append(f"Remitly USD welcome/page rate {welcome} (everyday rate stays snapshot unless GraphQL is available)")
    else:
        log.append("Remitly USD page rate not found; keeping snapshot")
    if eur:
        std = provider["quotes"]["EUR"]["standard"]
        std["rate"] = eur
        std["receive"]["100"] = round(100 * eur)
        std["receive"]["500"] = round(500 * eur)
        promo = provider["quotes"]["EUR"]["promo"]
        promo["rate"] = eur
        promo["receive"] = dict(std["receive"])
        log.append(f"Remitly EUR rate {eur}")
    else:
        log.append("Remitly EUR rate not found; keeping snapshot")


def refresh_western_union(snapshot: dict, log: list[str]) -> None:
    status, _ = fetch("https://www.westernunion.com/wuconnect/prices/catalog")
    if status != 200:
        log.append(f"Western Union catalog unavailable ({status}); keeping verified snapshot")
        return
    log.append("Western Union catalog responded; manual review still required before replacing fee ladders")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Write data/providers.json")
    args = parser.parse_args()

    snapshot = json.loads(DATA_PATH.read_text())
    log: list[str] = []
    refresh_mid_market(snapshot, log)
    refresh_sendwave(snapshot, log)
    refresh_orange_money(snapshot, log)
    refresh_lemfi(snapshot, log)
    refresh_remitly(snapshot, log)
    refresh_western_union(snapshot, log)

    today = date.today().isoformat()
    snapshot["verifiedAt"] = today
    months_fr = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"]
    y, m, d = today.split("-")
    snapshot["verifiedAtLabel"] = {
        "fr": f"{int(d)} {months_fr[int(m) - 1]} {y}",
        "en": date.today().strftime("%b %-d, %Y") if sys.platform != "win32" else date.today().strftime("%b %d, %Y"),
    }

    print("\n".join(log))
    if args.write:
        DATA_PATH.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n")
        print(f"wrote {DATA_PATH}")
    else:
        print("dry-run: pass --write to update data/providers.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
