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
- **AI-assisted offers:** Configure OpenAI, Claude, or Gemini and extract validated offers from copied bank promotion text.
- **Bank refresh pipeline:** Refresh configured bank sources with robots-policy checks, rate limits, per-bank errors, and partial updates.
- **Local persistence:** Wallet selections, pinned offers, the bill amount, and onboarding state are stored on the device.
- **Cross-platform UI:** Android, iOS, and web support through Expo.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | React Native 0.88.2 |
| Runtime and build tools | Expo 58.1.3 |
| Native API-key storage | Expo SecureStore 58.0.4 |
| Navigation | Expo Router 58.1.0 |
| Language | TypeScript 6.0.3 with strict mode |
| State and persistence | Zustand 5.1.0 + React Native AsyncStorage |
| UI | React Native, Expo Vector Icons, React Native Safe Area Context |
| Testing | Node test runner through `tsx` |
| Web | React DOM and React Native Web |

## Architecture

The app follows a small, feature-oriented React Native structure:

```text
src/
├── app/                 # Expo Router screens and layouts
│   ├── (tabs)/          # Offers, Compare, My Banks, and AI Setup tabs
│   └── offer/[id].tsx   # Dynamic offer details route
├── components/          # Reusable presentational components
├── data/seedData.ts     # Bundled banks, cards, categories, and offers
├── domain/              # Offer eligibility and profitability logic
├── services/            # Offer repository, secure provider keys, AI extraction, and bank sync
├── store/               # Zustand wallet, catalog, and refresh state
├── theme/               # Shared colors, spacing, typography, and formatting
└── types/               # Shared domain models
```

### Data flow

1. `seedData.ts` provides the fallback catalog of banks, credit cards, categories, and offers.
2. `offerRepository.ts` loads the on-device catalog at startup and exposes filtering and lookup operations over it. If no valid saved catalog exists, it uses seed offers.
3. `profitability.ts` evaluates minimum-spend, expiry, weekday, and day-of-month restrictions.
4. `useWalletStore.ts` stores the user's selected cards, saved offers, and estimated bill amount.
5. Expo Router screens display the evaluated and ranked offers.
6. AI Setup sends pasted promotion text and the selected bank's supported cards to the chosen provider, validates the response, and merges valid offers into the persisted catalog.
7. `bankPromotionSync.ts` requires the caller's source-permission policy, checks configured sources against `robots.txt`, applies per-host delays, uses the selected AI provider, and replaces only each bank's offers after successful validation. Failed banks retain their previously stored offers.

There is no app-owned backend. Provider calls go directly from the app to the selected AI service. The persisted catalog contains offers and non-secret refresh metadata only; provider credentials are not stored in it. Catalog snapshots are versioned, and unsupported or invalid snapshots are discarded in favor of the seed catalog.

## App structure

| Screen | Purpose |
| --- | --- |
| Offers | Browse and rank offers; filter by category, validity, and wallet eligibility |
| Compare | Select 2–4 cards and compare the best matching offer for a bill |
| My cards | Search banks and cards, then select the cards carried by the user |
| Offer details | View savings, eligibility, terms, validity, and copyable promo codes |
| AI setup | Configure provider keys and extract offers from copied promotion page text |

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

## Environment configuration

Offer and card data is bundled with the application. AI offer extraction is optional and requires a user-provided OpenAI, Anthropic, or Google API key. iOS and Android store keys using OS-backed secure storage; web holds keys in memory only for the current browser session. Keys are never persisted to AsyncStorage. Promotion text is sent directly to the selected provider and is not stored separately by the app.

## Validation

Run the strict TypeScript check:

```sh
npm run typecheck
```

Run the domain test suite:

```sh
npm test
```

The tests cover discount caps, minimum spend, weekday and date restrictions, expired offers, ranking behavior, seed-data coverage, catalog persistence, AI extraction validation/provider errors, and bank-source policy/partial-refresh behavior.

## Project scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the Expo development server |
| `npm run android` | Start Expo on Android |
| `npm run ios` | Start Expo on iOS |
| `npm run web` | Start the web build |
| `npm run typecheck` | Run TypeScript validation without emitting files |
| `npm test` | Run domain, catalog, and AI extraction tests |

## Updating offer data

The initial fallback catalog lives in `src/data/seedData.ts`. Live catalog reads and writes go through `src/services/offerRepository.ts`, which persists validated snapshots in device storage.
`src/services/bankPromotionSync.ts` defines the nine bank source URLs and the partial-refresh pipeline. The UI for triggering refresh and presenting its per-bank status is tracked separately.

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

- Background or user-triggered refresh controls are not included yet; the bank-refresh service is ready for the separate UI/scheduling work.
- AI extraction can omit or misinterpret promotion details; review the saved offer terms and confirm them with the bank.
- Bank pages may block app-based requests, restrict scraping in terms, or change format; callers must enforce applicable site terms, and disallowed robots paths and failed requests are skipped rather than bypassed.
- It does not verify card eligibility against a bank account.
- Savings and offer status are based on the configured sample terms and the user's device date.
- The app does not process payments or initiate card transactions.

## Disclaimer

Offer Tracker is an informational comparison tool. Confirm current promotion availability and all terms with the issuing bank or merchant before spending or submitting a purchase. The project does not guarantee a discount or installment approval.

## License

No license is currently specified in this repository.
