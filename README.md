# React Native Secure HTTP Cache

![Status](https://img.shields.io/badge/status-Em%20avaliação-yellow)
![Tipo](https://img.shields.io/badge/tipo-Arquitetura%20de%20refer%C3%AAncia-blue)
![Android](https://img.shields.io/badge/platform-Android-green)
![iOS](https://img.shields.io/badge/platform-iOS-lightgrey)
![TypeScript](https://img.shields.io/badge/TypeScript-%5E5.0.0-blue)
![React Native](https://img.shields.io/badge/React%20Native-%3E%3D0.70.0-blue)
![License](https://img.shields.io/badge/license-GPLv3-blue)

An enterprise-grade, architecture-driven, encrypted HTTP caching library for React Native applications. It seamlessly combines hardware-backed key vaults (**Android Keystore** and **iOS Keychain**), **AES-256-GCM AEAD encryption**, dynamic **Cache Policies**, and **SQLite persistence** with OWASP-compliant security defaults.

---

## Features

- **Hardware-Backed Key Vaults**: Uses native Android Keystore and iOS Keychain Services to generate and store cryptographic keys safely.
- **AES-256-GCM AEAD Encryption**: Automatically encrypts sensitive cache payloads in transit and at rest with random nonces and metadata binding (Associated Authenticated Data).
- **SHA-256 Obfuscated Cache Keys**: Endpoint URLs and query parameters are hashed to prevent exposure of sensitive query strings and user identifiers in local databases.
- **Flexible Cache Policies**: Configurable Cache-Control strategies (`cacheFirst`, `networkFirstFallbackCache`, `networkOnly`, `cacheOnly`) and policy resolution strategies (`httpHeadersFirst`, `httpHeadersOnly`, `configuration`).
- **SQLite Local Persistence**: Embedded database engine for fast, local cache storage and automatic expiration management.
- **Root & Jailbreak Detection**: Comprehensive device integrity verification helpers (`AndroidRootDetector` and `IosJailbreakDetector`).
- **Certificate Pinning & OWASP Compliance**: Configurable SSL/TLS pinning with built-in request timeouts to protect against Man-in-the-Middle (MitM) attacks.

---

## Platform Setup & Permissions

### Android Configuration

#### 1. Minimum SDK Version
Ensure your `android/build.gradle` or `android/app/build.gradle` specifies a minimum SDK version of **21** (API 21) or higher:

```groovy
buildscript {
    ext {
        minSdkVersion = 21
        compileSdkVersion = 34
        targetSdkVersion = 34
    }
}
```

#### 2. Android Manifest Permissions & Queries
Add the required permissions and `<queries>` declarations to your `android/app/src/main/AndroidManifest.xml`:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- Required for making HTTP/HTTPS network requests -->
    <uses-permission android:name="android.permission.INTERNET"/>
    <!-- Recommended to check network connectivity state -->
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE"/>

    <!-- Required on Android 11+ (API 30+) for root management package detection -->
    <queries>
        <package android:name="com.topjohnwu.magisk" />
        <package android:name="eu.chainfire.supersu" />
        <package android:name="com.noshufou.android.su" />
        <package android:name="com.koushikdutta.superuser" />
    </queries>

    <application ...>
        ...
    </application>
</manifest>
```

#### Android Security & Storage Details:
- **Android Keystore**: Uses native Android Keystore API (`AndroidKeyStore`) to generate and store 256-bit AES master keys safely in hardware-backed secure execution environments (TEE / StrongBox).
- **Root Detection (`AndroidRootDetector`)**: Inspects `su` binaries in system `PATH` directories (`/system/bin/su`, `/sbin/su`, `/data/local/xbin/su`), build tags (`test-keys`), mount options, and root management packages (Magisk/SuperSU).
- **SQLite Database**: Stored in the app's sandboxed private storage (`/data/data/<package_name>/databases/`). No external storage permissions are required.

---

### iOS Configuration

#### 1. Deployment Target
Ensure your iOS deployment target is set to **iOS 13.0** or higher in `ios/Podfile`:

```ruby
platform :ios, '13.0'
```

#### 2. Info.plist Configuration
Add the required URL schemes and security settings to your `ios/YourAppName/Info.plist`:

```xml
<dict>
    <!-- Required for jailbreak detection query support -->
    <key>LSApplicationQueriesSchemes</key>
    <array>
        <string>cydia</string>
        <string>sileo</string>
        <string>zbra</string>
    </array>

    <!-- Optional: App Transport Security configuration for local HTTP development -->
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsArbitraryLoads</key>
        <true/>
    </dict>
</dict>
```

#### iOS Security & Storage Details:
- **Keychain Services**: Uses iOS Keychain Services with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` protection level. Master keys and credentials remain hardware-encrypted and accessible only on the current device after the first device unlock.
- **Jailbreak Detection (`IosJailbreakDetector`)**: Inspects restricted system paths (`/Applications/Cydia.app`, `/Library/MobileSubstrate/MobileSubstrate.dylib`, `/bin/bash`, `/usr/sbin/sshd`, `/etc/apt`, `/Applications/Sileo.app`), write permissions outside the app sandbox, environment variables, and custom URL schemes.
- **SQLite Database**: Persisted securely in the app container's private `Library/Databases/` directory.

---

## Installation

Install `react-native-secure-http-cache` in your project using yarn or npm:

```bash
yarn add react-native-secure-http-cache
```

or

```bash
npm install react-native-secure-http-cache
```

For iOS, install cocoa pods:

```bash
cd ios && pod install
```

---

## Getting Started

### 1. Basic Initialization

Initialize `ReactSecureHttpCache` using the default configuration or custom options:

```typescript
import {
  ReactSecureHttpCache,
  CacheDefaultConfig,
  CacheStrategy,
  CachePolicyStrategy,
} from 'react-native-secure-http-cache';

const cacheFacade = new ReactSecureHttpCache({
  defaultConfig: new CacheDefaultConfig({
    ttlDuration: 15 * 60 * 1000, // 15 minutes (ms)
    maxStorageDuration: 7 * 24 * 60 * 60 * 1000, // 7 days (ms)
    cacheStrategy: CacheStrategy.networkFirstFallbackCache,
    policyStrategy: CachePolicyStrategy.httpHeadersFirst,
  }),
});
```

---

## CacheFacade Available Actions

The `CacheFacade` interface (implemented by `ReactSecureHttpCache`) exposes the following operations:

| Method | Description |
| :--- | :--- |
| `get(...)` | Performs HTTP GET requests with strategy resolution (`cacheFirst`, `networkFirstFallbackCache`, `networkOnly`, `cacheOnly`). |
| `post(...)` | Executes an HTTP POST mutation request. |
| `put(...)` | Executes an HTTP PUT mutation request. |
| `delete(...)` | Executes an HTTP DELETE mutation request. |
| `patch(...)` | Executes an HTTP PATCH mutation request. |
| `configurePinning(pins)` | Sets SHA-256 or Base64 hashes for SSL/TLS certificate pinning. |
| `saveCredential(...)` | Persists an encrypted key or credential string in hardware vaults (Android Keystore / iOS Keychain). |
| `getCredential(alias)` | Retrieves an encrypted credential or token string from hardware vaults. |
| `deleteAllCache()` | Flushes all entries from the local SQLite cache database. |
| `validateAllEntries()` | Runs a full sweep across all cache entries, removing expired or corrupted data, and returning a `SweepReport`. |
| `isDeviceCompromised()` | Checks if the current device is rooted (Android) or jailbroken (iOS). |

---

## Usage Examples

### 1. Making Secure HTTP GET Requests

Perform HTTP GET requests through `ReactSecureHttpCache`. Data is fetched from the network, evaluated against cache policies, encrypted if sensitive, and stored in SQLite:

```typescript
import { Options, CacheOptions, CacheStrategy } from 'react-native-secure-http-cache';

const result = await cacheFacade.get({
  endpoint: 'https://api.example.com/v1/user/profile',
  queryParams: { userId: '12345' },
  options: new Options({
    cache: new CacheOptions({
      strategy: CacheStrategy.networkFirstFallbackCache,
      ttlOverride: 30 * 60 * 1000, // 30 minutes
      hasSensitiveData: true, // Triggers AES-256-GCM encryption
    }),
  }),
});

console.log('Status Code:', result.statusCode);
console.log('Body:', result.body);
console.log('Cache Origin:', result.cacheOrigin); // network, cacheLocal, or cacheFallback
```

### 2. Performing HTTP Mutations (POST, PUT, DELETE, PATCH)

Execute standard HTTP methods directly via the facade:

```typescript
// POST Request
const postResult = await cacheFacade.post({
  endpoint: 'https://api.example.com/v1/user/update',
  body: { name: 'Jane Doe' },
});

// PUT Request
const putResult = await cacheFacade.put({
  endpoint: 'https://api.example.com/v1/user/settings',
  body: { theme: 'dark' },
});

// DELETE Request
const deleteResult = await cacheFacade.delete({
  endpoint: 'https://api.example.com/v1/user/session',
});

// PATCH Request
const patchResult = await cacheFacade.patch({
  endpoint: 'https://api.example.com/v1/user/status',
  body: { status: 'active' },
});
```

### 3. SSL/TLS Certificate Pinning

Configure certificate pinning with SHA-256 or Base64 hashes of expected server certificates:

```typescript
await cacheFacade.configurePinning([
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
]);
```

### 4. Vault Credentials Management

Store and retrieve encrypted credentials securely in Android Keystore or iOS Keychain:

```typescript
// Save credential
await cacheFacade.saveCredential({
  alias: 'auth_token',
  value: 'bearer_token_xyz_123',
});

// Retrieve credential
const token = await cacheFacade.getCredential('auth_token');
```

### 5. Full Cache Sweep & Cleanup Report

Trigger a full sweep across all cache entries to validate and remove expired or corrupted items:

```typescript
const sweepReport = await cacheFacade.validateAllEntries();
console.log('Total Checked:', sweepReport.checked);
console.log('Expired Removed:', sweepReport.expiredRemoved);
console.log('Corrupted Removed:', sweepReport.corruptedRemoved);
```

### 6. Device Integrity & Compromise Check

Detect if the device is rooted (Android) or jailbroken (iOS):

```typescript
const isCompromised = await cacheFacade.isDeviceCompromised();
if (isCompromised) {
  console.warn('Warning: Running on a compromised or rooted device.');
}
```

### 7. Clearing Local Cache

Flush all stored cache entries from the local database:

```typescript
await cacheFacade.deleteAllCache();
```

---

## Architecture

`react-native-secure-http-cache` follows a clean modular architecture:

- **CacheFacade**: Public entry point providing high-level operations.
- **CacheOrchestrator**: Coordinates network calls, policy evaluation, serialization, encryption, and storage fallback.
- **CachePolicyEngine**: Evaluates HTTP response headers (`Cache-Control`) and local overrides to determine caching rules.
- **CryptographyEngine**: Handles AES-256-GCM encryption and SHA-256 endpoint hashing.
- **KeyManager**: Interfaces with platform-native Keystore / Keychain services via TurboModule / Native Modules (`AndroidKeystoreManager` and `IosKeychainManager`).
- **CacheRepository**: Persistent SQLite database layer managing `CacheEntry` objects.
- **RootIntegrityValidator**: Platform-specific root and jailbreak detection.

---

## License

GNU General Public License v3.0 (GPLv3). See [LICENSE](LICENSE) for details.
