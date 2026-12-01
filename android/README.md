# Stermont Arcade Admin — Android APK

The web app lives at **https://stermontarcade.co.ke/admin/** and is the source of truth. The Android package is a Trusted Web Activity (TWA) wrapper around that installable PWA; it does not duplicate the catalogue or store data.

## App identity

- Android package ID: `co.ke.stermontarcade.admin`
- App name: Stermont Arcade Admin
- Start URL: `https://stermontarcade.co.ke/admin/`
- PWA manifest: `/admin/manifest.webmanifest`
- Branding: existing Stermont admin icons and purple/lime brand palette
- TWA config template: `twa-manifest.template.json`

## Release signing is intentionally not committed

A TWA must be signed with a persistent private key, and the website must publish the matching SHA-256 certificate fingerprint at `/.well-known/assetlinks.json`. Google Chrome verifies that relationship before removing browser UI. If the key or fingerprint does not match, Android falls back to a Custom Tab. Losing the private key prevents future APK updates under the same app identity.

**Never commit the keystore, its passwords, or an unredacted private key to this public repository.** Generate the release keystore in a secure local environment and keep an encrypted backup:

```bash
keytool -genkeypair -v -keystore admin-release.keystore -alias stermont-admin -keyalg RSA -keysize 2048 -validity 10000
keytool -list -v -keystore admin-release.keystore -alias stermont-admin
```

Record the SHA-256 fingerprint. Add the keystore and passwords to protected GitHub Actions secrets before enabling an automated release build. The public `assetlinks.json` must use the exact fingerprint of the key that signs the APK installed on the device. If Play App Signing is enabled later, add the Play app-signing certificate fingerprint as well as the upload certificate where appropriate.

## Build procedure

1. Deploy the PWA changes to GitHub Pages.
2. From a secure machine with Node.js 18+, Java and Android command-line tools, install Bubblewrap: `npm i -g @bubblewrap/cli`.
3. Validate the deployed PWA: `bubblewrap validate --url=https://stermontarcade.co.ke/admin/`.
4. Initialize a TWA project from `https://stermontarcade.co.ke/admin/manifest.webmanifest` and set the app identity above. Use `twa-manifest.template.json` as the reference for the generated `twa-manifest.json`.
5. Configure the private keystore path and alias, then build with Bubblewrap. Keep the keystore outside Git.
6. Publish the matching Digital Asset Links JSON at `https://stermontarcade.co.ke/.well-known/assetlinks.json`.
7. Verify the installed APK launches in full-screen TWA mode, then retain the same signing key for all updates.

## Current status

The PWA shell and isolated service worker are implemented in the admin app branch. A signed APK is not yet built: it depends on a persistent owner-controlled signing keystore and its matching Digital Asset Links fingerprint. No private key or signing password has been created or committed by this change.
