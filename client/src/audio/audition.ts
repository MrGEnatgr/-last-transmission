import type { SurvivorId } from '@dead-air/shared';

const INSTRUCTIONS: Record<SurvivorId, string> = {
  ward: 'Controlled, mature woman speaking on a radio. Precise and authoritative, emotionally guarded. Measured pace, minimal inflection, no theatricality.',
  mercer: 'Practical man in his early forties speaking on a radio. Slightly rough, tired, frightened but functional. Short natural sentences, understated fear, no heroics.',
  park: 'Young adult woman speaking on a radio. Observant and empathetic, struggling to remain composed. Careful pacing, restrained anxiety, natural hesitation.',
  sokolov: 'Mature man speaking on a radio. Restrained, measured, quietly intimidating. Suspicious but controlled, never shouting or exaggerated.',
  vale: 'Calm, articulate man speaking on a radio. Unusually composed and quietly reassuring. Ordinary human warmth, no horror performance, no supernatural vocal effect.',
};

export function getAuditionInstruction(survivorId: SurvivorId): string {
  return INSTRUCTIONS[survivorId];
}
