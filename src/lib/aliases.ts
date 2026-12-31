export type PersonAlias =
  | string
  | { name: string; spoiler: boolean | 'I' | 'II' | 'III' };

export type SpoilerAliasGroup = {
  scope?: 'I' | 'II' | 'III';
  names: string[];
};

export function aliasName(alias: PersonAlias): string {
  return typeof alias === 'string' ? alias : alias.name;
}

export function allAliasNames(aliases: PersonAlias[] | undefined): string[] {
  return (aliases ?? []).map(aliasName);
}

/** Aliases that can be shown without revealing a spoiler. */
export function visibleAliasNames(aliases: PersonAlias[] | undefined): string[] {
  return (aliases ?? [])
    .filter((alias) => typeof alias === 'string' || !alias.spoiler)
    .map(aliasName);
}

export function spoilerAliasGroups(aliases: PersonAlias[] | undefined): SpoilerAliasGroup[] {
  const groups: SpoilerAliasGroup[] = [];
  for (const alias of aliases ?? []) {
    if (typeof alias === 'string' || !alias.spoiler) continue;
    const scope = typeof alias.spoiler === 'string' ? alias.spoiler : undefined;
    const group = groups.find((g) => g.scope === scope);
    if (group) group.names.push(alias.name);
    else groups.push({ scope, names: [alias.name] });
  }
  return groups;
}
