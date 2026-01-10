# CryptoRecovery Agent - Product Requirements Document

## Original Problem Statement
Build an agent that can scan Gmail account (247itsabeautifulday@gmail.com) and find all related Bitcoin emails that link to accounts for Bitcoin mining profits and NFTs. Help user remember what accounts they have and who they have it with to locate accounts and recover earnings.

## User Persona
- Individual crypto investors who have lost track of various cryptocurrency accounts
- Users with multiple mining platforms, NFT marketplaces, and exchange accounts
- People trying to recover forgotten earnings from crypto investments

## Core Requirements
1. **Gmail Integration** - Scan Gmail for crypto-related emails
2. **Platform Detection** - Identify 15+ mining, NFT, and exchange platforms
3. **Email Categorization** - Sort by Mining, NFT, Exchange, Wallet categories
4. **AI Summaries** - GPT-powered analysis to extract account info
5. **Dashboard Views** - Overview, category views, timeline view
6. **Recovery Tracking** - Mark accounts as recovered and track progress
7. **Export** - CSV and JSON export for backup

## Technical Architecture
- **Backend**: FastAPI + MongoDB + Emergent LLM Integration
- **Frontend**: React + Tailwind CSS + Shadcn UI + Framer Motion
- **Auth**: Emergent Google OAuth with session tokens
- **AI**: OpenAI GPT-5.2 via Emergent Universal Key

## What's Been Implemented (Jan 10, 2026)
- [x] Landing page with Google Sign-in (Emergent OAuth)
- [x] Dashboard with category stats and email list
- [x] Sidebar navigation (Overview, Mining, NFTs, Exchanges, Wallets, Timeline)
- [x] Email scanning (simulated demo for testing)
- [x] Platform detection (10 platforms: NiceHash, OpenSea, Coinbase, etc.)
- [x] Category filtering and platform filtering
- [x] Timeline view showing emails by month
- [x] AI summary generation using Emergent LLM key
- [x] Email detail modal with AI analysis
- [x] **Recovery Progress Tracker** - Track which accounts you've recovered
- [x] **Export to CSV/JSON** - Download your recovery list
- [x] Mark as Recovered feature with visual indicators
- [x] Auth persistence via localStorage
- [x] Logout functionality

## Known Limitations
- **Gmail API**: Currently uses simulated demo emails for testing
- **Real Gmail Integration**: Requires user to complete Google OAuth flow to access real emails

## Prioritized Backlog

### P0 - Critical (Next Phase)
- [ ] Real Gmail API integration with Google OAuth scopes
- [ ] Parse actual email bodies for wallet addresses and account IDs

### P1 - Important
- [ ] Search/filter by keyword
- [ ] Notes feature per email
- [ ] Platform-specific recovery guides

### P2 - Nice to Have
- [ ] Multiple Gmail account support
- [ ] Scheduled re-scans
- [ ] Browser extension for quick scanning
- [ ] Mobile responsive optimization

## Next Action Items
1. Sign in with your Google account to enable real Gmail scanning
2. Use "Scan Gmail" to find all your crypto-related emails
3. Mark recovered accounts to track your progress
4. Export your recovery list as CSV for backup
