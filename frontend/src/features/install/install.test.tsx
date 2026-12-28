import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { deviceFor, isInAppBrowser, listenForInstall } from './install';
import { InstallGate } from './InstallGate';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-A155F) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

function visit(agent: string, standalone = false) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
  window.matchMedia = vi.fn().mockReturnValue({ matches: standalone });
  return render(<InstallGate>The app</InstallGate>);
}

beforeAll(listenForInstall);
beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

test('recognizes devices and browsers inside other apps', () => {
  expect(deviceFor(IPHONE, 5)).toBe('ios');
  expect(deviceFor(MAC, 5)).toBe('ios');
  expect(deviceFor(MAC, 0)).toBe('desktop');
  expect(deviceFor(ANDROID, 5)).toBe('android');
  expect(isInAppBrowser(`${ANDROID} Instagram 300.0`)).toBe(true);
  expect(isInAppBrowser(ANDROID)).toBe(false);
});

test('computers and the installed app go straight in', () => {
  visit(MAC).unmount();
  visit(IPHONE, true);
  expect(screen.getByText('The app')).toBeInTheDocument();
});

test('an iPhone sees the steps, and can continue for this visit', async () => {
  visit(IPHONE);
  expect(screen.queryByText('The app')).not.toBeInTheDocument();
  expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Use the browser this time' }));
  expect(screen.getByText('The app')).toBeInTheDocument();
});

test('Android installs with one tap', async () => {
  visit(ANDROID);
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  act(() => void window.dispatchEvent(event));
  await userEvent.click(screen.getByRole('button', { name: 'Install on this phone' }));
  expect(prompt).toHaveBeenCalledOnce();
  act(() => void window.dispatchEvent(new Event('appinstalled')));
  await waitFor(() => expect(screen.getByText('Installed')).toBeInTheDocument());
});
