import { WorkoutAgentOutputSchema, type AiUserContext, type WorkoutAgentOutput } from '@fitzen/contracts';
import { checkWorkout } from '../safety';
import { toStrictJsonSchema } from './jsonSchema';
import type { PlanAgent } from './types';

export type WorkoutAgentInput = {
  goal: string;
  experienceLevel: string;
  workoutLocation: string;
  sessionsPerWeek: number;
  sessionDurationMin: number;
  preferredActivities: string[];
  avoidStressOn: string[];
  lowIntensity: boolean;
  language: string;
};

export function workoutInput(ctx: AiUserContext, sessions: number): WorkoutAgentInput {
  return {
    goal: ctx.fitnessGoal,
    experienceLevel: ctx.experienceLevel,
    workoutLocation: ctx.workoutLocation,
    sessionsPerWeek: sessions,
    sessionDurationMin: ctx.sessionDurationMin,
    preferredActivities: ctx.activities,
    avoidStressOn: ctx.injuries,
    lowIntensity: ctx.healthFlags.includes('cardiometabolic') || ctx.experienceLevel === 'beginner',
    language: ctx.language,
  };
}

const SYSTEM = [
  'You are the FitZen workout planner. You write one week of general fitness sessions for a wellness app.',
  'The user message is JSON with the person\'s goal, experience, location, session count and length (chosen by the app).',
  'Rules:',
  '- Return exactly sessionsPerWeek sessions on distinct days (1-7), spread out with rest days between hard sessions.',
  '- Fit each session in sessionDurationMin including warm-up. Prescriptions are sets x reps or minutes, e.g. "3 x 10" or "10 min easy".',
  '- workoutLocation "home" means bodyweight or light dumbbells/bands only: no machines, barbells or cables.',
  '- Avoid exercises that load any body area in avoidStressOn; choose gentle alternatives.',
  '- If lowIntensity is true, keep effort moderate: no max-effort sets, no training to failure, no HIIT.',
  '- Prefer the listed preferredActivities when they fit.',
  '- No medical advice, diagnosis or rehabilitation claims. Safety notes are general (warm up, stop if pain).',
  '- Write all text in the language given by the ISO code in "language".',
  '- Keep it short: summary under 250 characters; session title under 50; 4 to 7 exercises per session, names under 50 characters;',
  '  prescription under 40 characters; notes one sentence under 160 characters; at most 3 safetyNotes, each under 140 characters.',
].join('\n');

export const workoutAgent: PlanAgent<WorkoutAgentInput, WorkoutAgentOutput> = {
  task: 'workout',
  schemaName: 'workout_week_plan',
  outputSchema: WorkoutAgentOutputSchema,
  jsonSchema: toStrictJsonSchema(WorkoutAgentOutputSchema),
  system: SYSTEM,
  check: (output, input) =>
    checkWorkout(output, {
      injuries: input.avoidStressOn,
      workoutLocation: input.workoutLocation,
      sessionsPerWeek: input.sessionsPerWeek,
      lowIntensity: input.lowIntensity,
    }),
};
