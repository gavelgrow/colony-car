/* Colony Law site: ONE place for every ID and flag. tools/build.py rewrites the "build" lines per target. */
window.COLONY_CONFIG = {
  build: 'production',            // 'preview' | 'production' (set by the build)
  trackingEnabled: true,      // preview: banner works, nothing is ever loaded. production: true
  ids: {
    ga4: 'G-PE176XX9Q9',
    ads: 'AW-18359050226',
    adsLabel: 'URXjCOCggN4cEPK_o7JE',   // existing secondary conversion (generate_lead). Fired directly after consent + successful submit; skipped for ?gg_test=1
    clarity: 'xyyikhrepy',
    callrailSwap: 'https://cdn.callrail.com/companies/766607142/8c68cad5240259b20bed/12/swap.js'
    // GTM-N2B8TXFQ is deliberately NOT loaded here: its triggers wait on Complianz, which does not exist on this host.
  },
  site: { host: 'losangeles.colonylaw.com', basePath: '/b/' },   // production home of version B (A is at the root). No CNAME file yet.
  embed: { slug: 'colony-law-b16dbd', src: 'https://app.gavelgrow.com/embed.js', origin: 'https://app.gavelgrow.com' },  // GavelGrow intake iframe; same slug on every page, version = landing path
  form: {
    mode: 'native',            // 'mock' (preview) | 'embed' (production default: GavelGrow iframe) | 'native' (our own forms POST to the lead API)
    // 'native' needs: (1) losangeles.colonylaw.com on the Turnstile widget hostname list, (2) one real submit proven. Do not switch before both.
    apiBase: 'https://app.gavelgrow.com',
    slug: 'colony-law-b16dbd',
    turnstileSiteKey: '0x4AAAAAAC_lB9JrSsnZ25yI',     // from GET /api/public/forms/colony-law-b16dbd
    turnstileSrc: 'https://challenges.cloudflare.com/turnstile/v0/api.js',   // loaded on the first form interaction only
    tier1LandingPage: true,  // decliners: send attribution.first.landing_page = origin+path (no query, no ids) so the platform's landing_page column shows /b/
    noteIncludesPage: true   // adds "Page: /b/..." to the lead notes so the A/B version can be read even when the visitor declined tracking
  },
  consent: { storageKey: 'colony_consent_v1', months: 12, honorGPC: true, honorDNT: true },
  versionTag: 'b',                                   // site_version on every event and lead (A = 'a', B = 'b')
  callNumbers: {
    display: '(866) 265-6699', tel: '+18662656699',  // exact visible text + tel: href used on every page
    // Visible default stays the main number so CallRail swap.js (after consent) can replace it. swap.js matches
    // digits with the pattern (xxx) xxx-xxxx, so the visible text must keep ordinary spaces.
    versionA: '__SET_CALL_NUMBER_A__',               // PLACEHOLDER: per-version CallRail tracked numbers (not decided; none created)
    versionB: '__SET_CALL_NUMBER_B__'
  },
  privacyPolicyUrl: 'https://colonylaw.com/privacy-policy/'         // set by the build (PRIVACY_URL in _build/build.py)
};
