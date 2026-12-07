import localFont from 'next/font/local';

// The terminal look: JetBrains Mono for everything you read, Space Mono for
// the small uppercase labels. Both are OFL fonts kept in public/fonts.
export const displayFont = localFont({ src: '../public/fonts/jetbrains-mono-latin.woff2', variable: '--font-display', weight: '100 800', display: 'swap' });
export const labelFont = localFont({ src: '../public/fonts/space-mono-latin.woff2', variable: '--font-label', weight: '400', display: 'swap', preload: false });
