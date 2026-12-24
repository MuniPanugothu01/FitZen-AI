import { describe, expect, it } from 'vitest';
import { classifyHelpIntent } from '../src/agents/helpAgents';

describe('classifyHelpIntent', () => {
  it('routes emergency, nutrition, workout, and app help before the model router', () => {
    expect(classifyHelpIntent('I have chest pain')).toBe('emergency');
    expect(classifyHelpIntent('How much protein is in this meal?')).toBe('nutrition');
    expect(classifyHelpIntent('Can I change my workout today?')).toBe('workout');
    expect(classifyHelpIntent('Where do I change units in settings?')).toBe('app_help');
    expect(classifyHelpIntent('Hello there')).toBeNull();
  });
});
