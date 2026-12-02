/* Colony Law PC landing site: every ID, flag and placeholder in one place.
   build-site.py replaces the two __TOKENS__ below per build. Edit the rest by hand. */
window.COLONY_CONFIG = {
  build: 'prod',                 /* 'preview' or 'prod' */

  /* Tracking. Loaded ONLY after the visitor clicks Accept (see consent.js, tracking.js). */
  ga4: 'G-PE176XX9Q9',
  googleAds: 'AW-18359050226',
  clarity: 'xyyikhrepy',
  callrailSwap: 'https://cdn.callrail.com/companies/766607142/8c68cad5240259b20bed/12/swap.js',
  /* NOT loaded here on purpose: GTM-N2B8TXFQ waits on Complianz and would never fire on this host. */

  consentStorageKey: 'colony_consent_v1',
  privacyUrl: 'https://colonylaw.com/privacy-policy/',
  consentVersion: 'v1',                /* bump when the banner wording changes; sent as consent_version with accepted leads */
  /* Google Ads secondary conversion (observation only): fired with the hashed phone after Accept on a successful, non-test submit. */
  adsConversionLabel: 'URXjCOCggN4cEPK_o7JE',
  consentMonths: 12,

  /* Which arm this build is. Sent as site_version on every event and in every lead. A at /, B at /b/. */
  siteVersion: 'a',
  pageVariant: 'default',
  versionTag: 'a',

  /* Call numbers: CallRail's tracked pool. The pages show the main line; swap.js (loaded only after Accept)
     swaps it for a pool number because 866-265-6699 is a swap target. */
  callNumbers: {
    display: '(866) 265-6699',      /* visible default: ordinary spaces, so CallRail swap.js can match and swap it */
    tel: '+18662656699',            /* tel: links stay on the main line; swap.js rewrites them after consent */
    /* Later: per-version tracked numbers. Leave null until Abram/CallRail provide them. */
    perVersion: { a: null, b: null }
  },

  /* Where the production site lives. A is the root, B is under /b/. No CNAME file yet (the parent session handles hosting). */
  site: { host: 'losangeles.colonylaw.com', aPath: '/', bPath: '/b/' },

  /* Lead form. Two modes, one flag:
       'embed'  = the GavelGrow intake iframe (embed.js). DEFAULT until Abram confirms the two items below.
       'native' = the custom 2-field forms on the page, POSTing JSON to the GavelGrow public leads API.
     Do NOT switch the default to 'native' until BOTH are true:
       1) losangeles.colonylaw.com is on the Cloudflare Turnstile widget's hostname list (GavelGrow's Cloudflare account), and
       2) one real submit from the live host has been proven end to end (lead row, alerts, nothing uploaded to Ads).
     To switch: change mode below (or rebuild with --form-mode native). Same slug on every page; the version is read from the landing page path. */
  form: {
    mode: 'native',
    slug: 'colony-law-b16dbd',
    embedSrc: 'https://app.gavelgrow.com/embed.js',
    apiBase: 'https://app.gavelgrow.com',          /* native mode POSTs to apiBase + /api/public/leads */
    turnstileSiteKey: '0x4AAAAAAC_lB9JrSsnZ25yI',  /* public key; matches GET /api/public/forms/colony-law-b16dbd -> turnstileSiteKey */
    turnstileSrc: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'   /* loaded on the first form interaction, never on page load */
  }
};

