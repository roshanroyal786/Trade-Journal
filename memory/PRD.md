# ForgeJournal - Product Requirements Document

## Original Problem Statement
Advanced Forex & Futures Trading Journal App - production-grade trading journal and analytics application for serious traders.

## Architecture
- **Backend**: FastAPI (Python) on port 8001 with /api prefix
- **Frontend**: React with Tailwind CSS + Shadcn UI on port 3000
- **Database**: MongoDB (motor async driver)
- **Auth**: JWT httpOnly cookies (access + refresh tokens)
- **Storage**: Emergent Object Storage for trade screenshots
- **Export**: CSV and PDF (fpdf2)

## User Personas
1. Active day traders (forex/futures) needing structured trade logging
2. Swing traders tracking multi-day positions
3. Prop firm traders needing accountability records

## Core Requirements (Static)
- Trade journal with full metadata, auto-calculations (pips, P&L, R:R)
- Dashboard with analytics (daily/weekly/monthly/yearly/all-time)
- Lot Size Calculator (floating modal)
- Compound Calculator with 3 scenarios
- Emotion & Psychology Tracker per trade
- Screenshot vault per trade (up to 6, via Object Storage)
- CSV and PDF export
- Settings & Account Profile
- JWT auth (login/register)
- Dark theme with trading-desk aesthetics

## What's Been Implemented (2026-04-07)
### Backend
- [x] JWT Auth (register, login, logout, me, refresh) with brute force protection
- [x] Admin seeding on startup
- [x] Trade CRUD (create, list, get, update, archive) with auto-calculations
- [x] Screenshot upload/download via Emergent Object Storage
- [x] Analytics endpoints (summary, daily-pnl, instruments, strategies, psychology)
- [x] Settings CRUD
- [x] CSV export
- [x] PDF export (fpdf2)
- [x] Pip value library (24 instruments)
- [x] MongoDB indexes

### Frontend
- [x] Login/Register pages with dark trading theme
- [x] Dashboard with summary cards, daily P&L chart, streak banners
- [x] Trade Journal list with search, filters, pagination
- [x] Trade Entry Form with collapsible sections (Trade Details, Position, Classification, Psychology, Notes)
- [x] Lot Size Calculator (floating Sheet modal)
- [x] Compound Calculator with 3 scenario comparison chart
- [x] Settings page (account, risk, instruments, strategy tags)
- [x] Sidebar navigation with collapse
- [x] CSV/PDF export buttons
- [x] Auto-draft save (30s interval for new trades)
- [x] Design system: Outfit/IBM Plex Sans/JetBrains Mono fonts, #00e676 profit, #ff1744 loss, #ffc400 warning

## Prioritized Backlog
### P0 (Critical - Next Phase)
- Calendar heatmap view (monthly P&L calendar)
- Screenshot gallery lightbox in trade detail view
- Data anomaly warnings (e.g., profit amount but marked Loss)

### P1 (Important)
- Behavioral flags auto-detection (revenge trade, overtrading, widened SL, FOMO)
- Monthly/Weekly/Yearly detailed analytics views
- Account growth curve chart
- Instrument & Strategy performance tables on dashboard
- Trade detail view page (separate from edit form)
- Overtrading threshold alert

### P2 (Nice to Have)
- Lot Size presets (save/recall)
- Dark/Light mode toggle
- Timezone-aware session tagging
- Advanced filtering (date range, multi-select)
- Pattern analysis ("You lose 73% of trades on Fridays")
- Problem gambling behavior detection
- Forgot password / Reset password flow

## Next Tasks
1. Calendar heatmap for monthly view
2. Screenshot gallery lightbox
3. Behavioral flags auto-detection
4. Detailed analytics views (weekly/monthly/yearly tabs)
5. Trade detail view (read-only with full data display)
