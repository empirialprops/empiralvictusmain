const suppliedLogoAliases: Record<string, string> = {
  '/logos/dolvero.png': '/__l5e/assets-v1/30c0ab85-8aa4-44e1-8357-43f6feeb92c6/dolvero.svg',
  '/logos/shark.png': '/__l5e/assets-v1/e810df0d-3973-4278-81f0-0e34b2d58323/original-172386154338779018.webp',
  '/logos/shark-funded.png': '/__l5e/assets-v1/e810df0d-3973-4278-81f0-0e34b2d58323/original-172386154338779018.webp',
  '/logos/alpha.png': '/__l5e/assets-v1/3be0eac6-f912-4f3f-8c5f-dca706baa846/alpha-capital.png',
  '/logos/5ers.svg': '/__l5e/assets-v1/c61b1070-5885-440b-b0ea-57ae81fb58c0/original-8161235633181626412.svg',
  '/logos/the-5ers.svg': '/__l5e/assets-v1/c61b1070-5885-440b-b0ea-57ae81fb58c0/original-8161235633181626412.svg',
  '/logos/the5ers.svg': '/__l5e/assets-v1/c61b1070-5885-440b-b0ea-57ae81fb58c0/original-8161235633181626412.svg',
  '/logos/fundingpips.svg': '/__l5e/assets-v1/2fcc7707-6f33-4982-9d7b-082d22a8a254/original-3456841279636091503.svg',
};

export function availableImageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url === '/logos/mff.svg') return undefined;
  if (url.startsWith('/logos/')) return suppliedLogoAliases[url] ?? url;
  return url;
}