# CertiFlow

An Excel-to-personalized-certificate sender. The first sheet must contain `name` and `email` columns; additional columns can be used in the email as `{{column_heading}}`.

## Run locally

1. Install Node.js 20+.
2. Run `npm install` in the root, then `npm run install:all`.
3. Copy `server/.env.example` to `server/.env` and enter your SMTP provider credentials. Gmail requires an App Password.
4. Run `npm run dev`, then visit the Vite address (normally `http://localhost:5173`).

Certificate templates currently support PNG/JPG. Names are centred in the recipient-name area and certificate numbers are generated in spreadsheet order as `RIF/2026/001`, `RIF/2026/002`, and so on. Use a clean template without a pre-filled student name or certificate number. Emails are only sent when SMTP settings are supplied.
