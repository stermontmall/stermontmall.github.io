// Shared M-Pesa Till banner used by the homepage and generated product descriptions.
export const MPESA_TILL = '7404546';
export function mpesaTillBanner({ compact = false } = {}) {
  return `<aside class="stm-till-banner${compact ? ' stm-till-banner--compact' : ''}" aria-label="Pay Stermont Arcade with M-Pesa Buy Goods Till">
    <div class="stm-till-banner__brand"><img class="stm-till-banner__safaricom" src="https://safaricom-staging.scanad.com/corporate-upgrade/images/SAF-MAIN-LOGO.png" alt="Safaricom" loading="lazy"><span class="stm-till-banner__phone" aria-hidden="true">☎</span><span>LIPA NA M-PESA</span></div>
    <div class="stm-till-banner__label">BUY GOODS · TILL NUMBER</div>
    <div class="stm-till-banner__number" aria-label="Till number ${MPESA_TILL}">${MPESA_TILL}</div>
    <p class="stm-till-banner__hint">STERMONT ARCADE · Pay securely with M-Pesa</p>
  </aside>`;
}
export const mpesaTillBannerCss = `
.stm-till-banner{box-sizing:border-box;display:block;width:100%;margin:16px 0;padding:clamp(14px,3vw,22px);overflow:hidden;border:1px solid #d9ead6;border-radius:16px;background:linear-gradient(135deg,#f5fff2 0%,#fff 58%,#eaf8e8 100%);box-shadow:0 5px 18px rgba(20,95,37,.09);color:#174b23;text-align:center}
.stm-till-banner__brand{display:flex;align-items:center;justify-content:center;gap:10px;color:#fff;background:linear-gradient(110deg,#168b35,#54b34d);margin:calc(clamp(14px,3vw,22px)*-1) calc(clamp(14px,3vw,22px)*-1) 14px;padding:12px 10px;font-weight:900;letter-spacing:.09em;font-size:clamp(18px,4vw,27px)}
.stm-till-banner__safaricom{display:block;width:clamp(105px,28%,160px);height:34px;object-fit:contain;object-position:center;background:transparent}.stm-till-banner__phone{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#fff;color:#e31b23;font-size:25px;font-weight:900;line-height:1}
.stm-till-banner__label{font-size:clamp(11px,2.4vw,14px);font-weight:800;letter-spacing:.12em;color:#378b3d}
.stm-till-banner__number{display:inline-block;margin:8px auto 4px;padding:7px 14px;border:2px solid #56a94d;border-radius:10px;background:#fff;color:#26883a;font-size:clamp(27px,7vw,42px);font-weight:900;letter-spacing:.14em;font-variant-numeric:tabular-nums;white-space:nowrap}
.stm-till-banner__hint{margin:5px 0 0;color:#53715a;font-size:12px;font-weight:600}
.stm-till-banner--compact{margin:12px 0;padding:12px;border-radius:12px}
.stm-till-banner--compact .stm-till-banner__brand{margin:-12px -12px 10px;padding:9px;font-size:18px}
.stm-till-banner--compact .stm-till-banner__number{font-size:clamp(25px,6vw,34px)}
`;
