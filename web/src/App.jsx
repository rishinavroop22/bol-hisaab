import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createDialog } from './dialog/machine.js';
import { createRecognizer } from './voice/recognizer.js';
import { createSpeaker } from './voice/speaker.js';
import { chime } from './voice/chime.js';
import { api } from './api.js';
import Home from './screens/Home.jsx';
import Helper from './screens/Helper.jsx';
import Onboarding from './screens/Onboarding.jsx';

const recognizer = createRecognizer();
const speaker = createSpeaker();
const dialog = createDialog({ recognizer, speaker, chime });
// Handy for demos and automated tests: window.bolHisaab.handleText('Verma ji se kitna lena hai')
window.bolHisaab = dialog;

function useDialog() {
  return useSyncExternalStore(dialog.subscribe, dialog.get);
}

function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const go = (p) => {
    history.pushState(null, '', p);
    setPath(p);
    window.scrollTo(0, 0);
  };
  return [path, go];
}

export default function App() {
  const state = useDialog();
  const [path, go] = usePath();
  const [loaded, setLoaded] = useState(false);
  const [profileInfo, setProfileInfo] = useState({ profile: null, states: [], minWage: null });

  const loadProfile = useMemo(
    () => async () => {
      try {
        const p = await api.profile();
        setProfileInfo(p);
        dialog.setProfile(p.profile, p.minWage);
      } catch {
        /* offline: keep whatever we had */
      }
      setLoaded(true);
      dialog.refresh();
    },
    [],
  );

  useEffect(() => {
    loadProfile();
    const online = () => dialog.refresh();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [loadProfile]);

  if (!loaded) return <div className="splash" aria-busy="true" />;

  if (path.startsWith('/helper')) {
    return <Helper dialog={dialog} state={state} profileInfo={profileInfo} onProfile={loadProfile} go={go} />;
  }
  if (!profileInfo.profile || !profileInfo.profile.name) {
    return (
      <Onboarding
        recognizer={recognizer}
        speaker={speaker}
        states={profileInfo.states}
        onDone={loadProfile}
        go={go}
      />
    );
  }
  return <Home dialog={dialog} state={state} recognizer={recognizer} go={go} />;
}
