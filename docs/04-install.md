<img src="logo.svg" width="48" alt="">

# Installing on phones

Finished in `frontend/src/features/install`. Every phone sees the install screen before sign-in until the app is on its home screen.

| Phone and browser | What happens |
| --- | --- |
| Android with Chrome, Edge or Samsung Internet | One button opens the phone's install window; the icon lands on the home screen |
| Android with another browser | Three illustrated steps |
| iPhone and iPad | Three steps with Share, then Add to Home Screen |
| Link opened inside WhatsApp, Instagram or Facebook | Asks to open the page in the browser first |
| Computer | Goes straight in |

## The limit
Phones do not let a website install itself without a tap, and Apple gives websites no install button. The app therefore asks every time, with the fewest taps each phone allows. "Use the browser this time" stays, so nobody is locked out when a browser cannot install. To remove it, delete that button in `InstallGate.tsx`.

A fully automatic install needs store apps. The same web app can be wrapped for Google Play and the App Store after Module 11.

## Check on real phones
- [ ] Android Chrome: button, window, icon, opens without the address bar
- [ ] iPhone Safari: steps match what the phone shows, icon, opens without the address bar
- [ ] Installed app opens in flight mode
- [ ] HTTPS is on; installing does not work without it
