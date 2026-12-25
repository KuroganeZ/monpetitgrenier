/**
 * Métadonnées publiques fournies au build par le déploiement. Un couple
 * incomplet ou non conforme ne doit jamais ressembler à une vraie version.
 */
export function resolveBuildVersion(
  version: string | undefined,
  commit: string | undefined,
): { version: string; commit: string } | null {
  if (
    !version || !/^v0\.[1-9][0-9]*$/.test(version) ||
    !commit || !/^[0-9a-f]{40}$/.test(commit)
  ) return null;
  return { version, commit };
}
