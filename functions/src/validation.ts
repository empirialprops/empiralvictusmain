export function isValidGiveawayTaskCount(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length >= 2 && value.length <= 4;
}

type GiveawayTask = { id: string; platform: string; url: string; verificationMethod: string };
type TaskVerification = { socialLinkId?: unknown; platform?: unknown; taskUrl?: unknown; verificationMethod?: unknown; status?: unknown };

export function hasMatchingVerifiedTasks(links: readonly GiveawayTask[], records: readonly TaskVerification[]): boolean {
  return links.length > 0 && links.every((link) => records.some((record) =>
    record.socialLinkId === link.id
      && record.platform === link.platform
      && record.taskUrl === link.url
      && record.verificationMethod === link.verificationMethod
      && record.status === 'verified',
  ));
}