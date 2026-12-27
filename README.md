# Teranga

SovereignSene comparator for sending EUR or USD to Senegal. Ranking uses net FCFA received.

## Update provider rates

Quotes live in `data/providers.json`. Edit that file, then run:

```bash
npm test
```

To refresh public endpoints that do not need secrets:

```bash
python3 scripts/refresh_rates.py        # dry-run
python3 scripts/refresh_rates.py --write
```

A GitHub Action runs every 3 hours, validates public quotes, and opens a data-only pull request. Failed or implausible fetches keep the previous timestamp and mark stale data. GitHub Pages publishes from `main`, so a validated data pull request still has to be merged before the live site changes. Western Union, Remitly, Ria, MoneyGram, Wave, Zobo, and Taptap Send can stay on the last verified snapshot when their public pages do not return a usable quote.

The site describes these figures as regularly updated provider rates, with methodology. They are not a guaranteed live checkout price.

## Local preview

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
