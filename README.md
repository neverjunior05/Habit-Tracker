# Pulse Habit Tracker

A modern, responsive habit tracker interface with local persistence, streaks, weekly progress, and GitHub-style 90-day heatmaps.

## Tech Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- localStorage for persistence

## Fonts And Palette

- Body/UI font: Inter via Google Fonts
- Heading/streak font: Space Grotesk via Google Fonts
- Light background: `#F8F9FB`
- Light cards: `#FFFFFF` with `0 2px 12px rgba(0,0,0,0.06)`
- Primary accent: amber `#F59E0B`
- Secondary accent: violet `#7C3AED`
- Success/streak: emerald `#10B981`
- Empty/missed heatmap cells: `#E2E8F0`
- Text: slate `#1E293B`
- Dark background: `#0F172A`

## Folder Structure

- `src/App.tsx`: Main React app, habit state, streak logic, heatmap mapping, modal, dashboard, detail view.
- `src/index.css`: Tailwind import, Google Fonts, theme tokens, dark-mode variant, and UI animations.
- `src/main.tsx`: React entry point.
- `index.html`: Vite HTML shell.
- `README.md`: Project documentation.

## Run Locally

1. Install dependencies with `npm install`.
2. Start the dev server with `npm run dev`.
3. Open the local Vite URL shown in your terminal.
4. Build for production with `npm run build`.

## Screenshot Placeholders

Light mode screenshot:

![Pulse habit tracker light mode screenshot placeholder](./screenshots/light-mode.png)

Dark mode screenshot:

![Pulse habit tracker dark mode screenshot placeholder](./screenshots/dark-mode.png)

## Future Improvements

- Add reminders and browser notifications.
- Add habit categories and filters.
- Add notes for individual completion days.
- Sync across devices with a backend.
- Add export/import for habit history.