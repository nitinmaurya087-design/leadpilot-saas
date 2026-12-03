# LeadPilot Mobile App Setup (`apps/mobile`)

## 1. Stack & Compatibility

- **Framework:** Expo SDK 52 (`expo ~52.0.38`), Expo Router (`~4.0.18`), React Native `0.76.9`, React `18.3.1`
- **Checked Compatibility:** `npx expo install --check` verified all dependencies match SDK 52 cleanly (`@react-native-async-storage/async-storage@1.23.1`, `react-native@0.76.9`, `query-string@7.1.3` for Hermes ES2024 compatibility).
- **Theme:** High-contrast monochrome (`#000000` canvas, `#111111`/`#181818` surfaces, `#FFFFFF` primary CTA with `#000000` text, `#FFFFFF`/`#D4D4D4`/`#A1A1A1` text hierarchy).

## 2. Automatic Backend Connectivity (`resolveApiBaseUrl`)

In [authContext.tsx](file:///Users/nitinmaurya/Desktop/Real%20estate%20client%20bot/apps/mobile/src/authContext.tsx):
1. Uses `EXPO_PUBLIC_API_BASE_URL` if explicitly set.
2. Otherwise extracts the MacBook's LAN IP from Metro's `NativeModules.SourceCode?.scriptURL` -> `http://<mac-lan-ip>:8080/api/v1` (enables zero-config connection from physical phones in Expo Go).
3. Falls back to `http://10.0.2.2:8080/api/v1` on Android Emulator or `http://localhost:8080/api/v1` on iOS Simulator.

## 3. Running on Physical Devices (Expo Go — Supported Immediately)

```bash
# Terminal 1: Start Spring Boot + PostgreSQL on port 8080
npm run dev:backend

# Terminal 2: Start Expo Metro bundler (LAN mode)
cd apps/mobile && EXPO_NO_TELEMETRY=1 npx expo start --host lan --port 8081
```
Install **Expo Go** (SDK 52) on your iPhone or Android device on the same Wi-Fi network and scan the QR code or open `exp://<your-mac-lan-ip>:8081`.

## 4. Simulator / Emulator Prerequisites on MacBook M2

On this machine, `xcode-select -p` points to `/Library/Developer/CommandLineTools` only (`xcrun simctl` unavailable) and Android SDK (`adb` / `emulator` / `ANDROID_HOME`) is not installed, so native simulator launch could not be executed locally. To run locally in simulators later:
- **iOS Simulator:** Install Xcode from the Mac App Store, open Xcode once to download iOS Simulator runtimes, then run `cd apps/mobile && npx expo start --ios`.
- **Android Emulator:** Install Android Studio + Android SDK Platform Tools + create an AVD, export `ANDROID_HOME=$HOME/Library/Android/sdk`, start the emulator, then run `cd apps/mobile && EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8080/api/v1 npx expo start --android`.
