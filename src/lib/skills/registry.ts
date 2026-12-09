import { builtinSkills } from './builtin';
import type { SkillDefinition } from './types';

export const skills: SkillDefinition[] = builtinSkills;

export function getSkill(id: string): SkillDefinition | undefined {
  return skills.find((skill) => skill.id === id);
}

export function agentSkills(): SkillDefinition[] {
  return skills.filter((skill) => skill.agentInvocable);
}

export function skillsSummary(): string {
  return agentSkills()
    .map((skill) => `- ${skill.id} (${skill.name}): ${skill.description}`)
    .join('\n');
}

export function skillCatalogForPlanner() {
  return agentSkills().map((skill) => ({
    id: skill.id,
    name: skill.name,
    description: skill.description,
    sensitive: skill.sensitive,
  }));
}
