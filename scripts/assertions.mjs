export const resumes = {
  en: { file: 'resume_en.pdf', sha256: '8b00467c61e49c6902d1ba520f4f3901ad770281ee526f8266cb39f10fde5546' },
  es: { file: 'resume_es.pdf', sha256: 'd9275773fcf7a23df6f081e4a562ffde52f4b26ec97828f8a4d287d4f3492638' },
  fr: { file: 'resume_fr.pdf', sha256: '261fa4a52e5dc593705b6264fca6d074fbdc9a8098f2bffab04dd22bbc0fdae5' },
};
export const pages = [{ language: 'en', path: '/' }, { language: 'es', path: '/es/' }, { language: 'fr', path: '/fr/' }];
export const removedRoute = /(?:^|\/)(?:posts|notes|bn|search)(?:\/|\.|$)/i;
export const tracking = /(?:googletagmanager\.com|google-analytics\.com|analytics\.google\.com|counter\.dev|umami\.is|clarity\.ms|hotjar\.com|disqus\.com)/i;
export const limits = { javascript: 250 * 1024, home: 1024 * 1024 };
