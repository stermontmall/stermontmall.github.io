// Shared exact owner-supplied M-Pesa Buy Goods banner used by the homepage and generated product descriptions.
export const MPESA_TILL = '7404546';
const BANNER_IMAGE = '/assets/stermont-mpesa-till-banner.webp';

export function mpesaTillBanner({ compact = false } = {}) {
  return `<aside class="stm-till-banner${compact ? ' stm-till-banner--compact' : ''}" aria-label="Stermont Arcade Buy Goods Till number ${MPESA_TILL}">
    <img class="stm-till-banner__image" src="${BANNER_IMAGE}" alt="STERMONT ARCADE — BUY GOODS TILL NUMBER 7404546 — Simple • Transparent • Honest" width="1536" height="1207" loading="lazy" decoding="async">
  </aside>`;
}

export const mpesaTillBannerCss = `
.stm-till-banner{box-sizing:border-box;display:block;width:100%;max-width:760px;margin:16px auto;padding:0;overflow:hidden;background:#fff;text-align:center}
.stm-till-banner__image{display:block;width:100%;height:auto;max-width:100%;object-fit:contain}
.stm-till-banner--compact{max-width:560px;margin:12px auto}
`;
