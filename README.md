# RKJAX SCANER

Russian-language interface scaffold for the cross-exchange spread scanner.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The current commit contains the interface layer only. Live exchange adapters, fee verification, order-book slippage calculations, regional availability checks, and the public offer text must be completed and tested before the interface can display actionable signals. The UI intentionally contains no fabricated sample opportunities.