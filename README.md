# ⚡ Reaper Scrapper — Web Page Audit Tool

A comprehensive, full-featured web page audit tool that analyzes any URL for SEO, performance, accessibility, security, broken links, and mobile friendliness — with a clean dark-themed dashboard UI.

## Features

- 🔍 **SEO Audit** — Meta tags (title, description, OG, Twitter cards), heading hierarchy, canonical URLs, robots meta, structured data / JSON-LD, keyword density
- ⚡ **Performance Audit** — Server response time, HTML page size, image lazy-loading, WebP detection, render-blocking resources, minification, resource hints
- ♿ **Accessibility Audit (a11y)** — Alt text on images, form labels, ARIA landmarks, skip navigation, keyboard focus, WCAG 2.1 checks, button/link accessible names, video captions
- 🔒 **Security Audit** — HTTPS enforcement, HSTS, Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, mixed content detection, info disclosure headers
- 🔗 **Link Checker** — Broken links (4xx/5xx), redirect chains, external vs. internal link counts, unsafe target=\_blank links
- 📱 **Mobile Friendliness** — Viewport meta, responsive images (srcset/picture), touch target sizes, media queries, fixed-width detection, font size checks
- 📊 **Dashboard UI** — Dark-themed, scored 0–100 per category, expandable detail cards, overall weighted score
- 📤 **JSON Export** — Download full audit results

## Tech Stack

| Layer    | Tech                                  |
|----------|---------------------------------------|
| Backend  | Node.js + Express                     |
| Parsing  | Cheerio (server-side HTML parsing)    |
| HTTP     | Axios                                 |
| Frontend | Vanilla HTML / CSS / JS (no framework)|

## Installation

```bash
git clone https://github.com/ISNTX/reaper-scrapper-.git
cd reaper-scrapper-
npm install
npm start
```

Open **http://localhost:3000** in your browser.

## Usage

1. Enter any URL in the input field (e.g. `https://www.airbnb.com`)
2. Click **Audit Page**
3. View scored results per category in the dashboard
4. Expand each card to see detailed findings and suggestions
5. Click **Export JSON** to download the raw audit data

## API

### `GET /api/health`
Health check endpoint.

**Response:**
```json
{ "status": "ok", "timestamp": "2024-01-01T00:00:00.000Z" }
```

### `POST /api/audit`
Run a full audit on a URL.

**Request body:**
```json
{ "url": "https://www.airbnb.com" }
```

**Response:**
```json
{
  "url": "https://www.airbnb.com",
  "finalUrl": "https://www.airbnb.com/",
  "auditedAt": "2024-01-01T00:00:00.000Z",
  "overallScore": 72,
  "meta": {
    "statusCode": 200,
    "responseTime": 450,
    "contentLength": 183420
  },
  "categories": {
    "seo": {
      "score": 85,
      "findings": [ { "status": "pass", "label": "Title Tag", "description": "Title found (35 chars): ..." } ],
      "suggestions": []
    },
    "performance": { ... },
    "accessibility": { ... },
    "security": { ... },
    "links": { ... },
    "mobile": { ... }
  }
}
```

Each `findings` item has:
- `status`: `"pass"` | `"warning"` | `"fail"`
- `label`: short category label
- `description`: human-readable details

## Scoring

| Category       | Weight |
|----------------|--------|
| SEO            | 20%    |
| Performance    | 25%    |
| Accessibility  | 20%    |
| Security       | 20%    |
| Links          | 10%    |
| Mobile         | 5%     |

**Score colors:** 🔴 0–39 · 🟡 40–69 · 🟢 70–100

## Environment Variables

| Variable | Default | Description        |
|----------|---------|--------------------|
| `PORT`   | `3000`  | HTTP port to listen |

## License

MIT © ISNTX
