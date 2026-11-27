# luckdraw

**Lucky Draw – Premium Gift Ceremony**

Web application for live event lucky draws, party games, and real-time projector/mobile sync built with React, TypeScript, Tailwind CSS, Framer Motion, Recharts, Express, and SQLite (`node:sqlite`) + SSE.

## Features
- **Main Display (`/display`):** Clean projector stage with 21 draw modes (Classic Wheel, Needle Dial, Luxury Reel, Vertical Drum, Spotlight Grid, Gachapon Capsule, Mystery Cards, Digital LED Matrix, Claw Crane, Golden Derby Race, Scratch Ticket Canvas, Golden Envelope, Bingo Hopper, Radar Lock, Code → Name, Group → Name, Royal Vault, Golden Plinko, Balloon Pop, Treasure Chest, and Live QR Bingo), sound effects, confetti, and fullscreen mode.
- **Live QR Bingo (`/bingo`):** Mobile-first 5×5 personal bingo card accessed via QR code on Wi-Fi/LAN with real-time number sync and server-verified BINGO claims.
- **Admin Dashboard (`/admin`):** Protected by session auth (`admin` / `luckydraw2026` by default), featuring Dashboard Overview, Participants Management (add/edit/delete/bulk paste/Excel & CSV import with duplicate prevention), Prize Management, Draw Control, Live Bingo Host, Winners & History (export Excel/CSV, undo latest, full round reset), and Settings.

## Getting Started

```bash
npm install
npm run dev
```

- Portal: `http://localhost:5173/`
- Main Display: `http://localhost:5173/display`
- Live Bingo Card: `http://localhost:5173/bingo`
- Admin Dashboard: `http://localhost:5173/admin`
