import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { ChannelId } from '@dead-air/shared';
import { BootScreen } from './components/BootScreen.js';
import { VoiceAudition } from './components/VoiceAudition.js';
import { Workstation } from './components/Workstation.js';
import { useGameSession } from './hooks/useGameSession.js';
import { usePushToTalk } from './voice/usePushToTalk.js';

const ThreeJsWorkstation = lazy(() =>
  import('./components/ThreeJsWorkstation.js').then((module) => ({ default: module.ThreeJsWorkstation })),
);
const RelayStation = lazy(() =>
  import('./relay/RelayStation.js').then((module) => ({ default: module.RelayStation })),
);

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement &&
    Boolean(target.closest('input, textarea, select, button, [contenteditable="true"]'));
}

export default function App() {
  if (new URLSearchParams(window.location.search).get('audition') === '1') {
    return <VoiceAudition />;
  }
  if (new URLSearchParams(window.location.search).get('visual') === 'relay') {
    const benchmark = new URLSearchParams(window.location.search).get('benchmark') === '1';
    const demo = new URLSearchParams(window.location.search).get('demo') === '1';
    return (
      <Suspense fallback={<div className="three-loading">INITIALIZING RELAY 04…</div>}>
        <RelayStation benchmark={benchmark} demo={demo} />
      </Suspense>
    );
  }
  return <GameApp />;
}

function GameApp() {
  const session = useGameSession();
  const visual3d = new URLSearchParams(window.location.search).get('visual') === '3d';
  const benchmark = new URLSearchParams(window.location.search).get('benchmark') === '1';
  const [booting, setBooting] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const controller = usePushToTalk({
    onSubmit: async (transcript) => { await session.send(transcript); },
    disabled: !session.poweredOn || session.receiving || session.busy,
    sessionId: () => session.state?.sessionId ?? null,
  });

  const handlePowerOn = useCallback(async () => {
    const success = await session.powerOn();
    if (!success) return;
    setBooting(true);
  }, [session.powerOn]);

  const handleRestart = useCallback(() => {
    controller.reset();
    void session.restart();
  }, [controller.reset, session.restart]);

  const handleSelectChannel = useCallback((channelId: ChannelId) => {
    controller.reset();
    session.selectChannel(channelId);
  }, [controller.reset, session.selectChannel]);

  useEffect(() => {
    if (!booting) return;
    const timeout = window.setTimeout(() => setBooting(false), 2800);
    return () => window.clearTimeout(timeout);
  }, [booting]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setArchiveOpen(false);
        return;
      }
      if (!session.poweredOn || isEditableTarget(event.target)) return;
      const channel = (`0${event.key}` as ChannelId);
      if (!['01', '02', '03', '04', '05'].includes(channel)) return;
      if (channel === '05' && !session.state?.flags.fifthSignal) return;
      handleSelectChannel(channel);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectChannel, session.poweredOn, session.state?.flags.fifthSignal]);

  if (!session.poweredOn) {
    return <BootScreen onPowerOn={() => void handlePowerOn()} busy={session.busy} error={session.error} />;
  }

  if (!session.state) return null;

  const workstationProps = {
      state: session.state,
      selectedChannel: session.selectedChannel,
      latestTransmission: session.latestTransmission,
      audioDiagnostics: session.audioDiagnostics,
      controller,
      receiving: session.receiving,
      busy: session.busy,
      error: session.error,
      actionResult: session.lastActionResult,
      booting,
      archiveOpen,
      onArchiveOpen: () => setArchiveOpen(true),
      onArchiveClose: () => setArchiveOpen(false),
      onSelectChannel: handleSelectChannel,
      onRestart: handleRestart,
      onClearError: session.clearError,
    };

  if (visual3d) {
    return (
      <Suspense fallback={<div className="three-loading">INITIALIZING WORKSTATION…</div>}>
        <ThreeJsWorkstation {...workstationProps} benchmark={benchmark} />
      </Suspense>
    );
  }

  return (
    <Workstation
      {...workstationProps}
    />
  );
}
