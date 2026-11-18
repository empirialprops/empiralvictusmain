const unavailableImportedAssetIds = [
  '5d32d149-1120-4ab6-bbcd-9f7e996dfb61',
  '37a5ad96-0799-4c89-b76a-bc81ab996489',
];

export function availableImageUrl(url: string | null | undefined): string | undefined {
  if (!url || unavailableImportedAssetIds.some((assetId) => url.includes(assetId))) return undefined;
  return url;
}