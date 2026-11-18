import { describe, expect, it } from 'vitest';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import { availableImageUrl } from '@/lib/compat/available-image-url';
import { DEFAULT_AD_CONFIG, sanitizeAdImages } from '@/lib/utils/ad-store';
import { DEFAULT_OFFER_POSTER, sanitizeOfferPosterImage } from '@/lib/utils/offer-popup-store';
describe('Imported formatting utilities', () => {
 it('returns a formatted currency string for a numeric amount', () => { expect(formatCurrency(5000)).toBe('$5,000'); });
 it('returns a formatted number string', () => { expect(formatNumber(200000)).toBe('200,000'); });
 it('merges conflicting classes into a string', () => { expect(cn('px-2', 'px-4')).toBe('px-4'); });
 it('preserves the restored original background image URL', () => {
  const url = '/__l5e/assets-v1/5d32d149-1120-4ab6-bbcd-9f7e996dfb61/original-7626288515399729217.png';
  expect(availableImageUrl(url)).toBe(url);
 });
 it('preserves configured external image URLs', () => {
  expect(availableImageUrl('https://cdn.example.com/logo.svg')).toBe('https://cdn.example.com/logo.svg');
 });
 it('resolves old company logo filenames to the matching supplied originals', () => {
  expect(availableImageUrl('/logos/shark.png')).toBe('/__l5e/assets-v1/e810df0d-3973-4278-81f0-0e34b2d58323/original-172386154338779018.webp');
  expect(availableImageUrl('/logos/dolvero.png')).toBe('/__l5e/assets-v1/30c0ab85-8aa4-44e1-8357-43f6feeb92c6/dolvero.svg');
  expect(availableImageUrl('/logos/the-5ers.svg')).toBe('/__l5e/assets-v1/c61b1070-5885-440b-b0ea-57ae81fb58c0/original-8161235633181626412.svg');
 });
 it('does not request logo filenames absent from the supplied original folder', () => {
  expect(availableImageUrl('/logos/mff.svg')).toBeUndefined();
 });
 it('preserves existing original logo paths that do not need aliases', () => {
  expect(availableImageUrl('/logos/alpha-capital.png')).toBe('/logos/alpha-capital.png');
 });
 it('keeps restored original logos and images from Firebase promotional settings', () => {
  const adConfig = sanitizeAdImages({
   ...DEFAULT_AD_CONFIG,
   logoUrl: '/__l5e/assets-v1/02d5ed83-17ff-478e-8bc6-84220ba28acc/velotrade.svg',
   backgroundImageUrl: '/__l5e/assets-v1/5d32d149-1120-4ab6-bbcd-9f7e996dfb61/original-7626288515399729217.png',
  });
  const posterConfig = sanitizeOfferPosterImage({
   ...DEFAULT_OFFER_POSTER,
   posterImageUrl: '/__l5e/assets-v1/37a5ad96-0799-4c89-b76a-bc81ab996489/original-2124795473801213245.jpg',
  });
  expect(adConfig.logoUrl).toBe('/__l5e/assets-v1/02d5ed83-17ff-478e-8bc6-84220ba28acc/velotrade.svg');
  expect(adConfig.backgroundImageUrl).toBe('/__l5e/assets-v1/5d32d149-1120-4ab6-bbcd-9f7e996dfb61/original-7626288515399729217.png');
  expect(posterConfig.posterImageUrl).toBe('/__l5e/assets-v1/37a5ad96-0799-4c89-b76a-bc81ab996489/original-2124795473801213245.jpg');
 });
 it('returns undefined for an empty configured image URL', () => {
  expect(availableImageUrl(undefined)).toBeUndefined();
 });
});
