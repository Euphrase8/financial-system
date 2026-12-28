/** A short buzz on phones that have one. iPhones and computers ignore it. */
const buzz = (pattern: number | number[]) => {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
};

export const haptic = {
  success: () => buzz(18),
  wrong: () => buzz([30, 50, 30]),
};
