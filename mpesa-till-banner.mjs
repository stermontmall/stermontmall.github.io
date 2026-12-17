// Shared M-Pesa Till banner used by the homepage and generated product descriptions.
// Now renders the Stermont Arcade own-brand sign (stermont-till-sign.svg); no third-party logo is hotlinked.
export const MPESA_TILL = '7404546';
export function mpesaTillBanner({ compact = false } = {}) {
  return `<aside class="stm-till-banner${compact ? ' stm-till-banner--compact' : ''}" aria-label="Pay Stermont Arcade with M-Pesa Buy Goods Till">
    <img class="stm-till-banner__sign" src="/stermont-till-sign.svg" width="1400" height="1100" alt="Stermont Arcade, Buy Goods Till Number ${MPESA_TILL}" loading="lazy">
    <p class="stm-till-banner__hint">STERMONT ARCADE · Pay securely with M-Pesa · Till ${MPESA_TILL}</p>
  </aside>`;
}
export const mpesaTillBannerCss = `
.stm-till-banner{box-sizing:border-box;display:block;width:100%;margin:16px 0;padding:0;overflow:hidden;border:1px solid #d9ead6;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(20,95,37,.09);color:#174b23;text-align:center}
.stm-till-banner__sign{display:block;width:100%;max-width:560px;height:auto;margin:0 auto}
.stm-till-banner__hint{margin:0;padding:6px 10px 10px;color:#53715a;font-size:12px;font-weight:600}
.stm-till-banner--compact{margin:12px 0;border-radius:12px}
.stm-till-banner--compact .stm-till-banner__sign{max-width:360px}
`;
