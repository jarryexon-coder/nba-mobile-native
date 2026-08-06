# Sports Analytics Mobile

This is a separate Expo/React Native interface for the existing web product. It does not modify or depend on the browser UI.

## Run it

1. In this directory, install the dependencies with npm install.
2. Start Expo with npm start.
3. Open the iOS simulator with npm run ios, Android emulator with npm run android, or scan the Expo Go QR code on a device.

## Structure

- App.tsx configures native stack and bottom-tab navigation.
- src/data/features.ts is the central catalog of web features and their mobile destinations.
- src/screens/ contains the reusable home, explore, feature, and settings screens.

Connect each feature screen to the matching API endpoint as that workflow is migrated from the web app.
