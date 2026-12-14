const base = (process.env.LHCI_BASE_URL || 'http://127.0.0.1:3100').replace(/\/+$/, '');

/**
 * Accessibility, best practices and SEO are hard gates at 100, matching the
 * live product contract. Performance is measured on the same three routes but
 * and performance has a realistic 0.85 floor measured on the same three routes.
 */
module.exports = {
  ci: {
    collect: {
      url: [`${base}/`, `${base}/tools`, `${base}/tools/repair-pdf`],
      // Median of 3: a single run on a shared CI runner is noisy enough to
      // dip under 0.85 without any real regression (verified locally green).
      numberOfRuns: 3,
      settings: {
        preset: 'desktop',
        chromeFlags: ['--no-sandbox', '--disable-dev-shm-usage'],
      },
    },
    assert: {
      assertions: {
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 1 }],
        'categories:seo': ['error', { minScore: 1 }],
        'categories:performance': ['error', { minScore: 0.85 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
};
