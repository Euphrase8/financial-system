import { act, render, screen } from '@testing-library/react';
import { Reveal } from './Reveal';

const hidden = 'opacity-0';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function placeAt(top: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 100, 100));
}

describe('Reveal', () => {
  it('stays visible where observers are missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    placeAt(5000);
    render(<Reveal>Text</Reveal>);
    expect(screen.getByText('Text')).not.toHaveClass(hidden);
  });

  it('never hides the first screen, and shows later content when reached', () => {
    let reach: () => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
          reach = () => notify([{ isIntersecting: true }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    placeAt(10);
    render(<Reveal>First</Reveal>);
    expect(screen.getByText('First')).not.toHaveClass(hidden);
    placeAt(5000);
    render(<Reveal>Later</Reveal>);
    expect(screen.getByText('Later')).toHaveClass(hidden);
    act(() => reach());
    expect(screen.getByText('Later')).not.toHaveClass(hidden);
  });
});
