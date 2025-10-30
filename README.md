# Utskriftskostnads-appen

En enkel React-app (Vite) där du laddar upp COUNTER XML-filer från en skrivare och får:
- Beräknad årsförbrukning
- Kostnad per sida (rörlig + fasta kostnader)
- PDF-export av rapport

## Kör lokalt

1. Installera beroenden:
```bash
npm install
```

2. Starta dev-server:
```bash
npm run dev
```

3. Öppna i webbläsaren (Vite visar URL).

## Bygge / Produktion
```bash
npm run build
npm run preview
```

## Noter
- Appen kör parsing i användarens webbläsare — inga filer skickas till server.
- Tailwind är förinställt; om du inte vill använda Tailwind kan du ta bort index.css och klasser.