import '@/i18n';

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { OVER_CAP } from '@shared/sim';

import { GameOverOverlay } from '@/game/GameOverOverlay';
import { PauseOverlay } from '@/game/PauseOverlay';
import { dispatchBack } from '@/utils/backStack';

describe('overlays', () => {
  it('Game Over shows the result and Retry/Home work; Back goes Home', async () => {
    const onRetry = jest.fn();
    const onHome = jest.fn();
    await render(
      <GameOverOverlay
        score={1234}
        best={2000}
        newRecord
        maxTier={7}
        reason={OVER_CAP}
        coins={12}
        onRetry={onRetry}
        onHome={onHome}
      />,
    );
    expect(screen.getByText('New record!')).toBeTruthy();
    expect(screen.getByText('The jar is full')).toBeTruthy();
    expect(screen.getByText('Biggest fruit: Pineapple')).toBeTruthy();
    expect(screen.getByText('+12 coins')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Retry'));
    expect(onRetry).toHaveBeenCalled();
    await act(async () => {
      dispatchBack();
    });
    expect(onHome).toHaveBeenCalled();
  });

  it('Pause: Back resumes; Restart asks first, and Back closes only the confirmation', async () => {
    const onResume = jest.fn();
    const onRestart = jest.fn();
    await render(<PauseOverlay onResume={onResume} onRestart={onRestart} onHome={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText('Restart'));
    expect(screen.getByText('Start over?')).toBeTruthy();
    await act(async () => {
      dispatchBack();
    });
    expect(onResume).not.toHaveBeenCalled();
    expect(screen.getByText('Paused')).toBeTruthy();
    await act(async () => {
      dispatchBack();
    });
    expect(onResume).toHaveBeenCalled();
    expect(onRestart).not.toHaveBeenCalled();
  });
});
