import { describe, expect, it } from 'vitest';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import { availableImageUrl } from '@/lib/compat/available-image-url';
import { DEFAULT_AD_CONFIG, sanitizeAdImages } from '@/lib/utils/ad-store';
import { DEFAULT_OFFER_POSTER, sanitizeOfferPosterImage } from '@/lib/utils/offer-popup-store';
describe('Imported formatting utilities', () => {
 it('returns a formatted currency string for a numeric amount', () => { expect(formatCurrency(5000)).toBe('$5,000'); });
 it('returns a formatted number string', () => { expect(formatNumber(200000)).toBe('200,000'); });
 it('merges conflicting classes into a string', () => { expect(cn('px-2', 'px-4')).toBe('px-4'); });
 it('skips the missing imported background asset instead of requesting it', () => {
  expect(availableImageUrl('/__l5e/assets-v1/5d32d149-1120-4ab6-bbcd-9f7e996dfb61/original-7626288515399729217.png')).toBeUndefined();
 });
 it('preserves configured external image URLs', () => {
  expect(availableImageUrl('https://cdn.example.com/logo.svg')).toBe('https://cdn.example.com/logo.svg');
 });
 it('keeps the restored original Velotrade logo from Firebase promotional settings', () => {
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
  expect(adConfig.backgroundImageUrl).toBeUndefined();
  expect(posterConfig.posterImageUrl).toBeUndefined();
 });
 it('recognizes every path under the missing original asset host as unavailable', () => {
  expect(availableImageUrl('https://preview.example/__l5e/assets-v1/02d5ed83-17ff-478e-8bc6-84220ba28acc/velotrade.svg')).toBe('https://preview.example/__l5e/assets-v1/02d5ed83-17ff-478e-8bc6-84220ba28acc/velotrade.svg');
  expect(availableImageUrl('https://preview.example/__l5e/assets-v1/5d32d149-1120-4ab6-bbcd-9f7e996dfb61/missing-background.png')).toBeUndefined();
  expect(availableImageUrl(undefined)).toBeUndefined();
 });
});
