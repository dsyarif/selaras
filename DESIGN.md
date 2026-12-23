# DESIGN.md - SIM-RENSTRA & RENJA SKPD (2025-2030)

## Design Read (R-37)

> **Reading this as:** Integrated Regional Government Medium-Term & Annual Planning System (`SIM-RENSTRA & RENJA SKPD 2025-2030`) for regional planners (BKPSDM), structured across 3 primary modules (Data Master, Data Renstra, Data Renja), in an executive sidebar-ledger layout with tasteful gradients, dial **ENERGY 1 / RHYTHM 2 / MOTION 2**.

## Liveliness Dials (R-37)

| Dial | Value | Specification |
| :--- | :--- | :--- |
| **ENERGY** | `1` (Calm) | Authoritative, editorial treasury aesthetic. Zero neon colors. Deep Charcoal (`#09090b` / `#18181b`) ground plane paired with rich gradients of Antique Bronze (`#b45309`, `#d97706`, `#f59e0b`). |
| **RHYTHM** | `2` (Balanced) | Left persistent collapsible sidebar (`w-64` / `w-20`) with 3 clear modules, sticky full-width top navbar with gradient accent strip and year filter pills, and fluid full-screen workspace. |
| **MOTION** | `2` (Fluid & Refined) | 200ms cubic-bezier tab fade-in transitions (`.animate-fade-in`), 150ms active button micro-scaling (`active:scale-95`), 200ms chevron disclosure rotations, and smooth modal dialog animations. Completely disabled when `prefers-reduced-motion: reduce` is active. |

---

## 3 Core Modules Architecture

1. **Modul 1: Data Master (`master`)**
   - Manages institutional groundwork: Pegawai & PPTK (NIP, Nama, Jabatan, Bidang, Status, WhatsApp, Password Login), Struktur Bidang SKPD (Sekretariat, PPIK, Mutasi & Promosi, Bangkom), and Standard Performance Units.
   - Interactive **Import Data Pegawai** module supporting direct Excel copy-paste (TSV), CSV upload, and automatic Bidang recognition.
   - High-density information moved to interactive detail modals with body scroll lock.
2. **Modul 2: Data Renstra (`renstra`)**
   - 5-year medium-term performance cascading (Program -> Indikator Outcome -> Kegiatan -> Subkegiatan).
   - Uncluttered executive cards by default, with one-click **Modal Detail Cascading** for in-depth indicator and budget drilldowns.
3. **Modul 3: Data Renja (`renja`)**
   - Annual operational work plan sourced directly from Renstra data for the active fiscal year.
   - Flexible view modes: **Struktur Hierarki (Program > Kegiatan > Subkegiatan)** and **Tabel Lengkap (Wrap Text)** tailored to fit a single viewport without horizontal clipping.
   - Multi-dimensional filters: Filter by Pengampu / PPTK, Filter by Bidang, and Filter by Status (Aktif vs Pagu 0).
   - One-click **Modal Detail Renja** for quarterly cashflow distributions (TW I-IV), Penetapan vs Perubahan shifts, and PPTK assignment.

---

## Typography System (Urbanist & JetBrains Mono)

- **Primary Typeface:** `Urbanist` (geometric yet warm editorial grotesk with distinct geometric numerals and strong x-height for clear Indonesian nomenclature legibility). Fallback includes `Almarose`, `-apple-system`, and `sans-serif`.
- **Monospace Typeface:** `JetBrains Mono` (`font-mono tabular-nums` for account codes, fiscal years, target values, and Rupiah currency amounts).
- Enforced via Tailwind v4 `@theme` configuration and root selector overrides to prevent system-default fallback to Segoe UI on Windows.

---

## Active Color & Gradient System (Corporate Charcoal & Bronze) (R-25, R-29)

The active palette is locked to **2 core color families + 1 subtle functional accent** (60 / 30 / 10 proportion) with refined gradients:

1. **Core 1 - Ledger Surface & Paper (`Zinc / Stone` - 60%)**
   - Light mode: `#f5f5f4` (`bg-stone-100/70`) canvas, `#ffffff` (`bg-white`) cards, `#09090b` (`text-zinc-950`, 18.5:1) primary ink, `#52525b` (`text-zinc-600`, 7.2:1) secondary text.
   - Dark mode: `#09090b` (`bg-zinc-950`) canvas, `#18181b` (`bg-zinc-900`) cards, `#fafafa` (`text-zinc-100`, 18.0:1) primary text, `#a1a1aa` (`text-zinc-400`, 8.5:1) secondary text.
2. **Core 2 - Institutional Authority (`Deep Charcoal & Antique Bronze Gradients` - 30%)**
   - `.gradient-bronze-primary`: `linear-gradient(135deg, #b45309 0%, #d97706 50%, #92400e 100%)` for active tabs, primary buttons, and highlight badges.
   - `.gradient-charcoal-card`: `linear-gradient(145deg, #18181b 0%, #11100f 60%, #1c1917 100%)` for modal headers and status callouts.
   - `.gradient-accent-strip`: `linear-gradient(90deg, #b45309 0%, #f59e0b 35%, #d97706 70%, #78350f 100%)` for topbar accent border.
3. **Accent - Status Indicators (`Emerald & Amber` - 10%)**
   - Emerald for active funding (`Pagu > 0`), Amber for pending/planning, Zinc for zero-pagu items.

---

## One-Line Reasons for Major Decisions (R-31, R-04)

- **Menu Consolidation:** Grouping into 3 focused modules (Master, Renstra, Renja) mirrors regional government planning workflows from organizational setup to medium-term commitments and annual execution.
- **Detail Modal Architecture:** Moving deep multi-tier cascading trees into modal dialogs prevents cognitive overload on main screens while preserving instant drilldown capability.
- **Color Gradients:** Subtle bronze-to-amber gradients add depth and warmth to institutional charcoal interfaces without introducing low-contrast neon slop.
- **Typography:** Explicit `@theme` binding in Tailwind v4 ensures `Urbanist` renders reliably across Windows environments without defaulting to Segoe UI.
