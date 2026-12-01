# Stermont Arcade Customer App — Release and signing

## What is included
- Root customer PWA at `/`, using the existing Stermont brand icons.
- Standalone display manifest, root service worker, offline fallback, and an install prompt on the storefront, checkout, account, and tracking pages.
- Separate Android Trusted Web Activity package: `co.ke.stermontarcade.shop`. This is distinct from the staff/admin app.
- Manual release workflow: `.github/workflows/build-customer-apk.yml`. It builds a signed APK, creates a GitHub release, publishes the Digital Asset Links fingerprint, and adds the official APK download link to `/app.html`.
- Customer accounts use the existing Neon Auth provider. Guest checkout remains supported.

## Required GitHub Actions secrets
A production APK must be signed with a persistent private keystore. Do not commit the keystore or passwords to Git.

Add these repository secrets under **Settings → Secrets and variables → Actions**:
- `CUSTOMER_ANDROID_KEYSTORE_BASE64`: base64-encoded contents of the customer app release keystore.
- `CUSTOMER_ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `CUSTOMER_ANDROID_KEY_ALIAS`: signing key alias.
- `CUSTOMER_ANDROID_KEY_PASSWORD`: signing key password.

Generate a dedicated key locally (keep the `.jks` file in a secure backup, never in the repository):
```bash
keytool -genkeypair -v -keystore stermont-customer-release.jks -keyalg RSA -keysize 4096 -validity 10000 -alias stermont-customer
base64 -w 0 stermont-customer-release.jks
```
Copy the base64 output directly into the GitHub secret, and set the other three values as separate secrets. Never paste the private key or passwords into a chat or commit.

After the customer PWA has deployed and the four secrets are present, run **Actions → Build Stermont Arcade Customer Android APK → Run workflow** on `main`. The workflow publishes the signed APK as a GitHub release asset and adds the verified app association. Future APKs must be signed with the same key to update existing installations.

## Customer account and order database
The migration file `sql/customer-accounts-and-guest-tracking.sql` was tested on Neon preview branch `customer-accounts-preview-20261201` (`br-divine-resonance-bhvsj6l2`) only. It is additive:
- authenticated orders receive their user ID server-side from `auth.user_id()`;
- `my_orders()` returns only the signed-in user's own order history;
- `claim_order()` links an old guest order only when the account email is verified, the order email matches, and the checkout phone matches;
- `track_order()` accepts either the checkout phone number or email with the order reference.

The migration has **not** been applied to the production Neon main branch. Customer registration is currently disabled in Neon Auth and must be enabled after the application changes are reviewed and ready to go live. Require email verification for new accounts.
