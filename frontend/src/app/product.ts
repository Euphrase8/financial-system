import type { AuthBrand } from '@/features/auth/AuthShell';
import { createFormatters } from '@/lib/format';

/** The name appears here, in index.html and in public/manifest.webmanifest. */
export const productName = 'Financial System';

export const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: 'Africa/Dar_es_Salaam' });

export const brand: AuthBrand = {
  name: productName,
  mark: '/icon.svg',
  headline: 'Know what is left before you spend it.',
  line: 'Every account, every shilling and every plan in one place.',
};
