export function hasAdminClaim(claims: Record<string, unknown> | undefined): boolean {
  return claims?.admin === true;
}