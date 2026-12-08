const c = v => `color-mix(in srgb, var(--${v}) calc(<alpha-value> * 100%), transparent)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        card: c('card'),
        fg: c('fg'),
        mute: c('mute'),
        accent: c('accent'),
      },
    },
  },
}
