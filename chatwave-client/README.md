# ChatWave client

React 19 + TypeScript + Vite single-page app for ChatWave, styled with Tailwind CSS 4.

Setup and configuration are in the [main README](../README.md).

```bash
npm install
npm run dev       # http://localhost:5173 (with VITE_PHONE=1 set, phones on the Wi-Fi too)
npm run lint
npm run check:locales   # every language has every translation
npm run build
```

## Structure

- `src/pages`: sign-in, sign-up, password reset, the chat page and `admin/` (the
  dashboard); the chat and the dashboard load on demand.
- `src/index.css`: how everything looks. Flat surfaces split by hairlines, one green for what
  you act on, warm neutrals for the rest; only what really floats (menus, dialogs, the
  sign-in form) has a shadow. Components use the semantic color tokens, so dark mode is a
  swap of values, and an element with the class `dark` or `light` is always that theme (the
  call screen, the samples in Settings). Text pairs are at least 4.5:1, icons and outlines
  3:1. Utilities: `card`, `icon-pattern` (the faint icons behind a chat and the sign-in
  band) and `range-slider`.
- `src/fonts.css`: Vazirmatn for Arabic and Latin alike, with its line height evened out so
  text sits in the middle of buttons. The font files come from npm, not from another site.
- `src/components/ui`: the pieces every page is made of (buttons, fields, dialogs, avatar…),
  plus shared class strings for menus, lists and segmented controls. `cn()` in
  `lib/utils.ts` knows the system's own shadow and radius names; add new ones there too.
  Use `Modal` for dialogs with a form, `SwitchRow` for a setting, and `OneLine` for names
  that may be too long: an English name in the Arabic app is cut at its own end.
- `src/components/auth`, `src/components/chat`: page-level pieces. The sign-in pages
  share `auth/AuthLayout.tsx`: a green band with what ChatWave is and does, and the form on
  a sheet that floats over the band's edge.
- The signed-in app (`pages/ChatPage.tsx`) is three columns on tablets and wider:
  `chat/NavRail.tsx` (chats, settings, admin, language, theme, account), a list, and what
  is open from it. Phones show one at a time, without the rail. A conversation arranges
  itself by its own width (`@container`), because the info panel may be open beside it.
- `src/components/calls`: someone calling, the call itself and its small window, over
  whatever page is open. `lib/calls/call.ts` runs the call.
- `src/i18n` and `src/locales`: translations with i18next. Only the language in use is
  downloaded. Keys are type-checked against `en.json`, plurals follow each language's
  rules (Arabic has six forms), and `lib/utils.ts` formats dates and numbers for the
  language. `<html dir>` switches to `rtl` for Arabic: layouts use logical classes (`ms-`,
  `ps-`, `start-`, `text-start`), direction-bound icons flip with `rtl:`, phone numbers,
  email addresses and codes stay left to right, and the charts mirror.
- Message status: `lib/receipts.ts` turns the API's `receipts` into each message's ticks
  (`chat/MessageStatusIcon.tsx`); `useMessages.ts` keeps them current while polling.
- `src/components/ui/PhoneField.tsx` and `src/lib/phone.ts`: phone numbers with a country
  picker, using libphonenumber-js. Both load on demand, so email sign-in stays light.
- `src/components/admin`: the dashboard's pieces, including dependency-free SVG charts
  in `admin/charts` (their colors are checked for color-blind safety and contrast).
- Profile photos: `settings/PhotoEditorDialog.tsx` opens when a picture is picked, to drag
  it into place and zoom (mouse, touch with pinch, or keyboard). `lib/cropImage.ts` does
  the arithmetic and draws the chosen square, at most 512 pixels across, so what's uploaded
  is small whatever the size of the original.
- `src/components/settings`: one page per settings category. To add a category, build
  its page, add it to `settingsCategories.ts` and give it a title and description under
  `settings.categories` in the translations; it gets a menu entry and a URL.
- Permissions: `stores/authStore.ts` has `selectCan(permission)`; the admin dashboard
  shows only the pages the user's role allows (`pages/admin/AdminApp.tsx`).
- Signed-in URLs: `/chat/:id` (a conversation), `/chat/:id/info` (with contact info
  open) and `/settings/:category`. `src/pages/ChatPage.tsx` reads them to lay out the
  two columns; phones show one column at a time.
- `src/hooks`: data fetching with TanStack Query. `useMessages.ts` holds the message
  history, polling, optimistic sending and edit/delete logic.
- `src/stores`: session (token and user), theme and hidden chat list, and the outbox of
  messages being sent.
- `scripts/phone.ts`: a Vite plugin for `composer phone`. This computer's network address
  answers with https, and passes the API and the real-time server on, so the phone needs one
  address and gets the microphone.
- `src/lib/axios.ts`: API client; a 401 on an authenticated request signs the user out.
