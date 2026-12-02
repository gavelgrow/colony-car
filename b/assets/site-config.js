/* Colony Law site: ONE place for every ID and flag. tools/build.py rewrites the "build" lines per target. */
window.COLONY_CONFIG = {
  build: 'production',            // 'preview' | 'production' (set by the build)
  trackingEnabled: true,      // preview: banner works, nothing is ever loaded. production: true
  ids: {
    ga4: 'G-PE176XX9Q9',
    ads: 'AW-18359050226',
    clarity: 'xyyikhrepy',
    callrailSwap: 'https://cdn.callrail.com/companies/766607142/8c68cad5240259b20bed/12/swap.js'
    // GTM-N2B8TXFQ is deliberately NOT loaded here: its triggers wait on Complianz, which does not exist on this host.
  },
  site: { host: 'losangeles.colonylaw.com', basePath: '/b/' },   // production home of version B (A is at the root). No CNAME file yet.
  embed: { slug: 'colony-law-b16dbd', src: 'https://app.gavelgrow.com/embed.js', origin: 'https://app.gavelgrow.com' },  // GavelGrow intake iframe; same slug on every page, version = landing path
  consent: { storageKey: 'colony_consent_v1', months: 12, honorGPC: true, honorDNT: true },
  versionTag: '__SET_VERSION_TAG__',                 // PLACEHOLDER: 'a' or 'b'; sent as site_version when set
  callNumbers: {
    display: '(866) 265-6699', tel: '+18662656699',  // exact visible text + tel: href used on every page
    // Visible default stays the main number so CallRail swap.js (after consent) can replace it. swap.js matches
    // digits with the pattern (xxx) xxx-xxxx, so the visible text must keep ordinary spaces.
    versionA: '__SET_CALL_NUMBER_A__',               // PLACEHOLDER: per-version CallRail tracked numbers (not decided; none created)
    versionB: '__SET_CALL_NUMBER_B__'
  },
  formMode: 'embed',            // 'mock' (preview: stepper + fake success) | 'embed' (production: GavelGrow iframe)
  privacyPolicyUrl: ''         // PLACEHOLDER: footer shows a visible TODO until this is set
};
