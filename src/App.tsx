import { useEffect } from 'react';
import { Frame } from './components/Frame';
import { TabBar } from './components/TabBar';
import { useStore } from './state/store';
import { TAB_SCREENS } from './state/types';
import { setSound, unlockAudio } from './juice/audio';
import { setHaptics } from './juice/haptics';

import { Onboarding } from './screens/Onboarding';
import { Lobby } from './screens/Lobby';
import { Browse } from './screens/Browse';
import { Slot } from './screens/Slot';
import { Ascent } from './screens/Ascent';
import { LiveRoulette } from './screens/LiveRoulette';
import { Offers } from './screens/Offers';
import { Club } from './screens/Club';
import { Cashier } from './screens/Cashier';
import { Withdraw } from './screens/Withdraw';
import { Account } from './screens/Account';
import { RealityCheck } from './screens/RealityCheck';
import { BreakLock } from './screens/BreakLock';

export default function App() {
  const { s, d } = useStore();

  useEffect(() => setSound(s.sound), [s.sound]);
  useEffect(() => setHaptics(s.haptics), [s.haptics]);

  // Audio can only start after a real gesture.
  useEffect(() => {
    const go = () => unlockAudio();
    window.addEventListener('pointerdown', go, { once: true });
    return () => window.removeEventListener('pointerdown', go);
  }, []);

  const onBreak = !!s.limits.breakUntil && Date.now() < s.limits.breakUntil;

  return (
    <Frame>
      <div className="scroll" style={{ flex: 1, position: 'relative', zIndex: 10 }}>
        {s.screen === 'onboard' && <Onboarding />}
        {s.screen === 'lobby' && <Lobby />}
        {s.screen === 'browse' && <Browse />}
        {s.screen === 'slot' && <Slot />}
        {s.screen === 'ascent' && <Ascent />}
        {s.screen === 'live' && <LiveRoulette />}
        {s.screen === 'offers' && <Offers />}
        {s.screen === 'club' && <Club />}
        {s.screen === 'cashier' && <Cashier />}
        {s.screen === 'withdraw' && <Withdraw />}
        {s.screen === 'account' && <Account />}
      </div>

      {s.toast && (
        <div className="toast-wrap">
          <div className="toast" key={s.toastId} role="status">
            {s.toast}
          </div>
        </div>
      )}

      {TAB_SCREENS.includes(s.screen) && <TabBar />}

      {s.realityCheckDue && <RealityCheck />}
      {onBreak && <BreakLock until={s.limits.breakUntil!} onEnd={() => d({ t: 'go', screen: 'lobby' })} />}
    </Frame>
  );
}
