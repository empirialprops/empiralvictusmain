const unavailableImportedAssetPath = '/__l5e/assets-v1/';

export function availableImageUrl(url: string | null | undefined): string | undefined {
  if (!url || url.includes(unavailableImportedAssetPath)) return undefined;
  return url;
}