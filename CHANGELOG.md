# Changelog

All notable changes to Daybook will be documented in this file.

## 1.3.1 - 2026-12-10

### Fixes
* Bug fixes.

## 1.3.0 - 2026-12-10

### What's new
* **Theme Editor** - Make Daybook your own. Settings → Appearance → **New custom theme** opens a full-screen editor with a live preview of the board, buttons, cards and charts. Nothing changes for good until you **Save**; **Discard** puts it all back.
* **Curated looks** - Start from eight ready-made looks: Professional, Focus Paper, Midnight Terminal, Dr. Doom, Barbie Pink, Matcha Latte, Aura Lilac and High Contrast. Each sets colours, fonts, wallpaper, top bar and cards together; click it again to undo.
* **Colours that stay readable** - Pick one base colour (or a quick palette) and **Generate from base** builds the full set for light and dark. Fine-tune any colour by name: background, cards, text, buttons, borders, danger, and the five chart colours.
* **Wallpapers** - Eleven built-in backdrops, or upload your own photo (PNG, JPG, WebP, even animated GIF). Set how visible and how soft (blurred) it is. Your uploads stay in a wallpaper library you can reuse across themes.
* **Fonts** - Choose body and heading fonts from eleven bundled faces (DM Sans, Inter, Plus Jakarta, Space Grotesk, Source Serif 4, Fraunces, JetBrains Mono, VT323 and more). All work offline.
* **Shape, cards and top bar** - Corners from Sharp to Soft; cards Normal, Translucent or Apple Glass; top bar Solid, Frosted or Transparent. Menus and pop-ups stay solid so text is always readable.
* **Manage your themes** - Rename, duplicate or delete custom themes, and copy a theme as CSS or JSON to share. Default and Spider-Verse stay as they are, locked.
* **Light / dark switch in the top bar** - Light, Dark or System, one click from any screen (Spider-Verse stays dark).
* **Apps** - A new Apps page lists companion apps made for Daybook users. First up: **Stickies**, paper reminders that land on your desktop. Download for Mac or Windows; each app installs, updates and uninstalls on its own.

### Improvements
* **Local AI** - Cleaner engine and model screen: clear install status, sizes and progress.
* **Tray** - The tray menu shows what you're working on and updates faster, with fewer disk reads.
* **Notifications** - One consistent toast style across the Board, Projects, Analytics, Settings and Updates.
* **Polish** - Refined Projects, Analytics and Updates screens, and Spider-Verse touch-ups.

## 1.2.2 - 2026-10-08

### Fixes
* Bug fixes.

## 1.2.1 - 2026-10-08

### Fixes
* **Windows app icon** - Taskbar / Start Menu / `.exe` now use the new Daybook notebook icon. Tray had updated in 1.2.0, but the main app icon stayed on the old mark because the Windows icon file was transparent and did not embed correctly.

## 1.2.0 - 2026-10-08

### What's new
* **Richer task details** - When you add or edit a task, you get a full formatting toolbar: headings, bold/italic/underline, lists, links, colors, tables, images, code, and more. Switch to Source if you prefer raw HTML.
* **Simpler daily email** - Open Email draft for a clean preview of today’s update. Copy it, polish the wording when you want, then Open Gmail to paste and send. Opening Gmail marks that day’s email as sent.
* **Analytics you can share** - Analytics now names the period (this week, last 7 / 30 / 90 days) with real date spans, clearer charts, and an **Export task report** CSV (created, updated, completed / still running) for your manager.
* **Email settings tab** - Settings has an Email tab for To / Cc chips, sign-off, backlog-in-email, and a live draft preview.
* **Appearance tab** - Theme lives under Settings → Appearance (Default vs Spider-Verse).
* **Projects page** - Search, color, notes, default project, archive/restore, and delete from Projects.
* **Categories you control** - In Settings → Projects, drag categories to reorder, set a default, add or rename, and delete (tasks move to Other).
* **Daybook brand icons** - New notebook app icon, installer sidebar, and crisp system-tray glyph across Windows and macOS.
* **Tray shortcuts** - The system tray shows what you're working on and offers New Task, Pause Reminders, and Generate EOD.
* **Updates that behave** - Windows can restart and install updates cleanly. Mac builds that aren’t signed walk you through Download DMG instead of a fake “Restart” success.

### Improvements
* Times on the Board use familiar 12-hour clocks (e.g. `9:15 am`).
* Long links and rich text wrap instead of spilling out of cards.
* Email bullets no longer use checkmark emojis - status stays on the task title.
* Settings Save stays pinned at the bottom so it’s hard to miss.
* Loading screens and in-app brand mark use the new Daybook notebook logo.
* Dialogs and drawers use clearer overlays; Spider-Verse keeps its HUD pause veil.

## 1.1.1 - 2026-09-01

### What's new
* **Spider-Verse theme** - A new pixel-art HUD inspired by Spidey Tracker: chunky borders, cream CTAs, corner cobwebs, and a light-blue outer frame.
* **Ambient spider decor** - Hanging spiders on the board and screens; interactive drag-and-swing on the silk thread.
* **Action beats** - Quick Thwip when you add a task and a hero landing when you move one to Done (Spider-Verse theme only).
* **Spidey loading screen** - Pixel swing troupe on first visit while the app loads.
* **Pixel UI polish** - Buttons, cards, columns, tables, settings, and forms use stepped pixel corners across the Spider-Verse theme.

### Improvements
* **Theme picker** - Choose **Spider-Verse** alongside the default theme in Settings → Profile.
* **Readability** - Brighter text contrast and cleaner column borders in Spider-Verse mode.

### Fixes
* **Carry-forward tasks** - Completing or updating carried tasks no longer causes them to reappear on the next day’s board.
* **Performance** - Reduced GPU-heavy effects so the Spider-Verse theme stays smooth on everyday office laptops.

## 1.1.0 - 2026-08-11

### What's new
* **Smaller, faster install** - Daybook takes less space and runs better on everyday office laptops.
* **Local AI is optional** - Install the AI engine and a model only when you want on-device wording polish for email drafts.
* **Clearer Settings** - Side tabs (Profile, Schedule, Projects, Behavior, Data) so you can find options quickly.
* **Better Updates screen** - Each version has its own release card; easier to see what changed.
* **Smarter task bullets** - Paste several lines at once and Daybook splits them into separate bullet points automatically.
* **Cleaner daily email** - Backlog tasks are left out of end-of-day drafts by default. Turn on **Include Backlog in EOD email** in Settings if you want them.

### Improvements
* **Polish wording** - Email drafts show polished titles and details more reliably, with clearer feedback when Local AI is used.
* **Faster, offline-ready UI** - Icons and fonts load instantly without waiting on the internet.
* **Reminders** - Wait a few seconds after startup before nudging you, so login stays smooth on slow PCs.
* **Windows notifications** - Reminders now show the Daybook name and icon instead of a generic Electron label.

## 1.0.2 - 2026-08-04

### Fixes
* **Small screens / onboarding:** Onboarding and app shell now scroll so Next / Submit stay reachable on short laptop displays; sticky action buttons; lower minimum window size.
* **Windows double app:** Enforce a single running instance so opening Daybook no longer spawns two windows and two tray entries.
* **Windows autostart:** Stop registering both AutoLaunch and Electron login items (that combo launched Daybook twice at sign-in).
* **Tray icon:** Show a real Daybook tray icon on Windows instead of a blank/missing icon.

## 1.0.1 - 2026-08-03

### Fixes
* **EOD reminder:** End-of-day now builds and shows the email draft immediately (no more blank side panel until reopen).
* **Hourly reminder:** Hourly nudge opens the **New task** dialog so you can log work right away.
* **Local AI downloads:** Cancel and pause work reliably; clearer handling for network errors, disk space issues, and interrupted downloads with Resume / Discard.
* **Reminders:** Hourly/EOD bring you back to the Board if you were on another tab, and survive window reopen more reliably.
* **Updates check:** Correct “update available” detection (`isUpdateAvailable`) instead of falsely reporting up to date in some cases.

### Improvements
* Mac packaging hooks for signing/notarization readiness (Developer ID + notarize when secrets are configured).
* Local AI download UX: Pause, Cancel, Resume, and Discard for partial downloads.

## 1.0.0 - 2026-07-31

Welcome to **Daybook v1.0.0**! This is the initial stable release of Daybook, a local-first daily work tracker and automated email companion tailored for office teams.

### Key Features

* **Offline Task Board**: Manage your daily tasks using a clean drag-and-drop Kanban board layout. Sort tasks across `Backlog`, `In progress`, and `Done` columns seamlessly.
* **Auto-Carry-Over**: Stop copying outstanding work log items. Daybook automatically carries forward unfinished tasks (status WIP or Backlog) from your previous active work date on launch.
* **Automated Daily Email Drafts**: Instantly compile your daily achievements into styled Markdown, plain text, and Verdana-formatted HTML updates. Hand off directly to Gmail with a deep link or copy to your clipboard with a click.
* **Local On-Device AI Wording Polish**: Polish and clean up your task title details using on-device quantized LLMs (including Qwen 2.5, Llama 3.2, Phi 3, and Gemma 2). Runs completely offline without api keys.
* **Sleek Analytics Dashboard**: Track project distributions, task categories, completion streak stats, average day durations, and hourly log activity tables.
* **Time and Schedule Scheduler**: Set custom working days and shift hours. Receive customizable hourly nudges to log details and daily end-of-day prompts to send reports.
* **Auto-Launch & OS Tray Integration**: Enable autostart in Settings to run Daybook in the background. Manage tasks quickly via right-clicks on the desktop tray.
* **GitHub Release Auto-Updates**: Stay updated automatically. Daybook pulls, downloads, and prompts to install new versions directly from GitHub Releases.
