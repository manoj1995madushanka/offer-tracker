# Offer Tracker

Offer Tracker is a cross-platform React Native app for discovering and comparing Sri Lankan credit-card promotions. It helps cardholders filter offers by merchant and category, estimate savings for a bill amount, compare eligible cards, save useful offers, and view terms before making a purchase.

## Features

- **Personal wallet:** Search and select supported credit cards by bank, network, and tier.
- **Offer discovery:** Browse offers by category, merchant, and eligibility.
- **Savings calculator:** Enter an estimated bill amount to calculate the expected LKR discount.
- **Profitability ranking:** Sort eligible offers by savings and effective discount percentage.
- **Card comparison:** Compare 2–4 cards side by side for a selected category or merchant.
- **Saved offers:** Pin offers for quick access from the Offers tab.
- **Offer details:** View discount caps, minimum spend, valid dates, installment options, promo codes, eligibility, and terms.
- **Local persistence:** Wallet selections, pinned offers, the bill amount, and onboarding state are stored on the device.
- **Daily background refresh:** Configure a local time for best-effort iOS/Android background work.
- **Cross-platform UI:** Android, iOS, and web support through Expo.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | React Native 0.88.2 |
| Runtime and build tools | Expo 58.1.3 |
| Navigation | Expo Router 58.1.0 |
| Language | TypeScript 6.0.3 with strict mode |
| State and persistence | Zustand 5.1.0 + React Native AsyncStorage |
| Background work | Expo BackgroundTask + Expo TaskManager (iOS and Android) |
| UI | React Native, Expo Vector Icons, React Native Safe Area Context |
| Testing | Node test runner through `tsx` |
| Web | React DOM and React Native Web |

## Architecture

The app follows a small, feature-oriented React Native structure:

```text
src/
├── app/                 # Expo Router screens and layouts
│   ├── (tabs)/          # Offers, Compare, and My Cards tabs
│   └── offer/[id].tsx   # Dynamic offer details route
├── components/          # Reusable presentational components
├── data/seedData.ts     # Bundled banks, cards, categories, and offers
├── domain/              # Offer eligibility and profitability logic
├── services/            # Repository interface for offer queries
├── store/               # Zustand wallet state and AsyncStorage persistence
├── theme/               # Shared colors, spacing, typography, and formatting
└── types/               # Shared domain models
```

### Data flow

1. `seedData.ts` provides the local catalog of banks, credit cards, categories, and offers.
2. `offerRepository.ts` exposes filtering and lookup operations over that catalog.
3. `profitability.ts` evaluates minimum-spend, expiry, weekday, and day-of-month restrictions.
4. `useWalletStore.ts` stores the user's selected banks, saved offers, bill amount, and refresh settings.
5. Expo Router screens display the evaluated and ranked offers.

The catalog is bundled seed data. No live provider or backend is currently connected, so scheduled work cannot retrieve new bank promotions.

## App structure

| Screen | Purpose |
| --- | --- |
| Offers | Browse and rank offers; filter by category, validity, and wallet eligibility |
| Compare | Select 2–4 cards and compare the best matching offer for a bill |
| My cards | Search banks and cards, then select the cards carried by the user |
| Offer details | View savings, eligibility, terms, validity, and copyable promo codes |

## Offer calculation

The savings engine applies these rules:

- Percentage and BOGO offers calculate savings from the entered bill amount and respect a maximum discount cap.
- Flat-LKR offers subtract the listed amount without exceeding the bill.
- 0% installment/EPP offers are reported as payment-plan options rather than cash savings.
- Savings are set to zero when the offer is expired or the bill is below the minimum spend.
- Validity is checked against the current date, plus any configured weekday or day-of-month restrictions.
- The final payable amount is the entered bill less the calculated net savings.
- Ranking prioritizes eligibility, then savings, then effective discount percentage.
- The first profitable match for each merchant/category pair is marked as the **Best Pick**.

All figures are estimates. Promotion availability, exclusions, taxes, merchant participation, and bank terms may change.

## Background refresh

On the **My banks** screen, enable daily background refresh and enter a 24-hour local time (`HH:mm`). The default preference is local midnight. Changing the enabled state or a valid time cancels and re-registers the native task. The operating system controls when background work runs: it may be delayed, coalesced, or skipped, and the selected time is not a guarantee. Expo and the operating systems also impose minimum intervals and battery/execution limits.

Reliable web background scheduling is unsupported. The web app remains available in the foreground; with the current bundled catalog, reloading the page is the manual way to reload that same data. The background task currently reads the bundled catalog only and does not fetch live offers. A live provider and a foreground in-app refresh action are not implemented in this version.

## Prerequisites

Install the following before running the project:

- **Node.js 20 or newer** is recommended.
- **npm** (included with Node.js).
- For a physical device: the [Expo Go](https://expo.dev/go) app.
- For an emulator or simulator:
  - Android Studio with an Android Virtual Device, or
  - Xcode on macOS with an iOS Simulator.
- For web: a modern browser.

## Getting started

Clone the repository and install dependencies:

```sh
git clone https://github.com/manoj1995madushanka/offer-tracker.git
cd offer-tracker
npm install
```

Start the Expo development server:

```sh
npm start
```

Then use the terminal menu or Expo interface to choose a target:

| Target | Command | Notes |
| --- | --- | --- |
| Development menu | `npm start` | Scan the QR code with Expo Go or open a configured emulator |
| Android | `npm run android` | Starts Expo and opens a connected device/emulator |
| iOS | `npm run ios` | Available with Xcode on macOS |
| Web | `npm run web` | Starts the Expo web app in the default browser |

Press `r` in the Expo terminal to reload or `q` to quit.

## Provider setup and local keys

No AI provider, bank API, or provider credential is configured or required by the current application. There are no provider setup steps until a live source is integrated. Do not add credentials to source files, AsyncStorage, or version control. For local development, `.env.local` and `.env.*.local` files are ignored by Git; any future client-side provider integration must account for the fact that bundled app credentials are extractable and must not be treated as secrets.

## Validation

Run the strict TypeScript check:

```sh
npm run typecheck
```

Run the domain test suite:

```sh
npm test
```

The tests cover discount caps, minimum spend, weekday and date restrictions, expired offers, ranking behavior, and seed-data coverage.

## Project scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the Expo development server |
| `npm run android` | Start Expo on Android |
| `npm run ios` | Start Expo on iOS |
| `npm run web` | Start the web build |
| `npm run typecheck` | Run TypeScript validation without emitting files |
| `npm test` | Run the offer profitability tests |

## Updating offer data

The current sample catalog lives in `src/data/seedData.ts`. It is not automatically checked against bank or merchant websites.

- Add or update banks in `banks`.
- Add or update card products in `creditCards`.
- Add or update categories in `categories`.
- Add or update offers in `offers`.
- Use `src/types/models.ts` to add fields or new offer types.
- Update `profitability.ts` when introducing a new discount or eligibility rule.

After editing seed data, run `npm run typecheck` and `npm test`.

## Repository conventions

- Keep domain rules in `src/domain/`; UI screens should consume evaluated results.
- Keep reusable models in `src/types/models.ts`.
- Keep query and lookup behavior behind `OfferRepository`.
- Use `useWalletStore` for wallet-related state that should persist.
- Keep shared visual values in `src/theme/tokens.ts`.
- Follow strict TypeScript and Expo Router route conventions.

## Known limitations

- Offer data is sample/local seed data for nine banks and may be outdated or inaccurate; no live source is currently integrated.
- The app does not fetch data from bank or merchant APIs or run AI extraction.
- It does not verify card eligibility against a bank account.
- Savings and offer status are based on the configured sample terms and the user's device date.
- iOS and Android background execution is controlled by the operating system and is not an exact-time alarm. Web background scheduling is unsupported.
- The app does not process payments or initiate card transactions.

## Disclaimer

Offer Tracker is an informational comparison tool. Confirm current promotion availability and all terms with the issuing bank or merchant before spending or submitting a purchase. The project does not guarantee a discount or installment approval.

## License

No license is currently specified in this repository.
