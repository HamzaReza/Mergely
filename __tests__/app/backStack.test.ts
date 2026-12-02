import { backStackDepth, dispatchBack, pushBackHandler } from '@/utils/backStack';

describe('back stack', () => {
  it('runs only the topmost handler; removing it restores the one below', () => {
    const calls: string[] = [];
    const removeA = pushBackHandler(() => (calls.push('a'), true));
    const removeB = pushBackHandler(() => (calls.push('b'), true));
    expect(dispatchBack()).toBe(true);
    expect(calls).toEqual(['b']);
    removeB();
    dispatchBack();
    expect(calls).toEqual(['b', 'a']);
    removeA();
    expect(backStackDepth()).toBe(0);
    expect(dispatchBack()).toBe(false);
  });
});
