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

1. Deploy the PWA changes to GitHub Pages and confirm `https://stermontarcade.co.ke/admin/` loads.
2. Generate the persistent release keystore described above. Never upload it as a repository file.
3. In GitHub repository Settings → Secrets and variables → Actions, add these secrets:
   - `ADMIN_ANDROID_KEYSTORE_BASE64` — base64-encoded keystore file (`base64 -w0 admin-release.keystore` on Linux).
   - `ADMIN_ANDROID_KEYSTORE_PASSWORD` — keystore password.
   - `ADMIN_ANDROID_KEY_ALIAS` — `stermont-admin` (or the alias you chose).
   - `ADMIN_ANDROID_KEY_PASSWORD` — private-key password.
4. Open Actions → **Build Stermont Admin Android APK** → Run workflow on `main`.
5. The workflow builds a signed APK, writes the matching SHA-256 certificate fingerprint to `/.well-known/assetlinks.json`, and triggers the Pages rebuild. It uploads the APK as the `stermont-admin-android-apk` artifact for 14 days. The private keystore is never included in the artifact.
6. Download the APK artifact from the successful workflow run, install it on Android, and confirm it opens the admin in full-screen TWA mode. Keep the same keystore for every future release.

For a local Bubblewrap validation, use Node.js 18+, Java and Android command-line tools: `npm i -g @bubblewrap/cli`, then `bubblewrap validate --url=https://stermontarcade.co.ke/admin/`. The checked-in `twa-manifest.template.json` documents the Android identity and branding.

## Current status

The PWA shell and isolated service worker are implemented in the admin app branch. A signed APK is not yet built: it depends on a persistent owner-controlled signing keystore and its matching Digital Asset Links fingerprint. No private key or signing password has been created or committed by this change.
