# iOS release checklist

## Native subscriptions

Create these auto-renewable subscriptions in App Store Connect. The product IDs
must be exact. Because a customer may hold multiple sport packages, create four
separate subscription groups: MLB, NFL, NBA, NCAA, and SuperStats. Put each
package's weekly and monthly products in that package's group.

| Package | Weekly product ID | Monthly product ID |
| --- | --- | --- |
| MLB | `com.jerryjiya.myapp_new.mlb.weekly` | `com.jerryjiya.myapp_new.mlb.monthly` |
| NFL | `com.jerryjiya.myapp_new.nfl.weekly` | `com.jerryjiya.myapp_new.nfl.monthly` |
| NBA | `com.jerryjiya.myapp_new.nba.weekly` | `com.jerryjiya.myapp_new.nba.monthly` |
| NCAA | `com.jerryjiya.myapp_new.ncaa.weekly` | `com.jerryjiya.myapp_new.ncaa.monthly` |
| SuperStats Projections | `com.jerryjiya.myapp_new.superstats.weekly` | `com.jerryjiya.myapp_new.superstats.monthly` |

Use the prices already selected for the sport packages: $19.99 weekly and $59.99
monthly. Use $39.99 weekly and $119.99 monthly for SuperStats Projections. Add
a localized display name, description, review screenshot, and subscription
review information for every product.

Create the same products in RevenueCat and attach them to a current offering.
The iOS app user ID must remain the Firebase UID; the app already sets this when
the signed-in user opens the subscription screen.

Create five matching RevenueCat entitlements: `mlb_access`, `nfl_access`,
`nba_access`, `ncaa_access`, and `superstats_access`. Attach each package's two
products to its matching entitlement.

Set the RevenueCat public iOS SDK key only in `.env`:

```sh
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=appl_your_public_ios_key
```

Set a long random webhook authorization value only in Railway, then configure
that exact value as the Authorization header for the RevenueCat webhook:

```sh
railway variables set REVENUECAT_WEBHOOK_AUTHORIZATION='replace-with-a-long-random-secret'
```

Webhook URL:

```text
https://pleasing-determination-production.up.railway.app/api/webhooks/revenuecat
```

## Store preparation

- Add a 1024 × 1024 app icon at `assets/icon.png`, then set `expo.icon` to it in
  `app.json`. Do not use a transparent background.
- Supply the App Store privacy-policy URL, support URL, and required App Privacy
  questionnaire answers.
  - Privacy policy: `https://pleasing-determination-production.up.railway.app/privacy`
  - Support: `https://pleasing-determination-production.up.railway.app/support`
- Add iPhone screenshots for the signed-out, sports-data, subscription, and
  account-management experiences.
- In App Store Connect, provide an active sandbox tester and review notes that
  explain how to sign in and where to subscribe or restore purchases.
- Test subscribe, restore purchases, cancellation, renewal, and account deletion
  through TestFlight. The RevenueCat native SDK requires an EAS build/TestFlight;
  it is not a complete Expo Go purchase test.

## Build and submit

```sh
npx eas login
npx eas build --platform ios --profile production
npx eas submit --platform ios --profile production
```

The production profile increments the iOS build number automatically.
