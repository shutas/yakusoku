import { useEffect, useRef, useState } from 'react';
import { isAssignable } from './rooms';
import type { Analysis, Evidence, Health, Problem, Scenario, Stage } from './types';

const networkProblem: Problem = {
  code: 'desk_unreachable',
  description: 'Could not reach the local desk service. Check that it is running and try again.',
  retry: true,
};

async function get<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Desk service unavailable.');
  return response.json();
}

export function useDesk() {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [evidence, setEvidence] = useState(new Map<string, Evidence>());
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [appliedChanges, setAppliedChanges] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const startingScenario = useRef<Scenario | null>(null);
  const revision = useRef(0);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void Promise.all([
      get<Scenario[]>('/api/scenarios', signal),
      get<Health>('/api/health', signal).catch(() => null),
    ]).then(([scenarios, services]) => {
      if (signal.aborted) return;
      if (!scenarios.length) throw new Error('Scenarios unavailable.');
      const opening = scenarios[0];
      startingScenario.current = opening;
      setScenario(opening);
      setHealth(services);
    }).catch(() => {
      if (!signal.aborted) setLoadError(true);
    });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [loadAttempt]);

  function invalidate() {
    revision.current += 1;
    pending.current?.abort();
    pending.current = null;
    setAnalysis(null);
    setAppliedChanges(null);
    setProblem(null);
    setStage(null);
  }

  async function run(snapshot: Scenario) {
    if (pending.current) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const requestRevision = ++revision.current;
    const token = crypto.randomUUID();
    pending.current = controller;
    setAnalysis(null);
    setAppliedChanges(null);
    setProblem(null);
    setStage('reading');

    const progress = window.setInterval(() => {
      void get<{ stage: Stage | null }>('/api/progress/' + token, signal).then(({ stage }) => {
        if (stage && !signal.aborted && requestRevision === revision.current) setStage(stage);
      }).catch(() => {});
    }, 180);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', 'X-Analysis-Token': token },
        body: JSON.stringify({ revision: requestRevision, scenario: snapshot }),
      });
      const payload = await response.json();
      if (signal.aborted || requestRevision !== revision.current) return;
      if (!response.ok) {
        setProblem(payload.code && payload.description ? payload as Problem : networkProblem);
        return;
      }
      const result = payload as Analysis;
      if (result.revision !== requestRevision) {
        setProblem(networkProblem);
        return;
      }
      setEvidence(new Map(snapshot.reservations.map(({ guest }) => [guest, {
        source: result.sources.extraction[guest],
        events: result.events[guest],
        commitments: result.commitments.filter((item) => item.guest === guest),
      }])));
      setAnalysis(result);
    } catch {
      if (!signal.aborted && requestRevision === revision.current) setProblem(networkProblem);
    } finally {
      window.clearInterval(progress);
      if (pending.current === controller) {
        pending.current = null;
        setStage(null);
        // Stop an in-flight progress read after the analysis has finished.
        controller.abort();
      }
    }
  }

  function resetDemo() {
    if (!startingScenario.current) return;
    invalidate();
    setEvidence(new Map());
    setScenario(startingScenario.current);
  }

  function toggleRoom(number: string) {
    if (!scenario || scenario.rooms.find((room) => room.number === number)?.occupied) return;
    const rooms = scenario.rooms.map((room) => room.number === number ? { ...room, available: !room.available } : room);
    const next = { ...scenario, rooms };
    invalidate();
    setScenario(next);
    if (scenario.reservations.every(({ guest }) => evidence.has(guest))) void run(next);
  }

  function assignGuest(number: string, guest: string | null) {
    const room = scenario?.rooms.find((item) => item.number === number);
    if (!scenario || !room || room.occupied) return;
    if (guest !== null && (!room.available || !scenario.reservations.some((item) => item.guest === guest))) return;
    const reservations = scenario.reservations.map((item) => {
      if (item.guest === guest) return { ...item, assigned_room: number };
      if (item.assigned_room === number) return { ...item, assigned_room: null };
      return item;
    });
    invalidate();
    setScenario({ ...scenario, reservations });
  }

  function applyPlan() {
    if (!scenario || analysis?.status !== 'feasible' || !analysis.plan ||
        analysis.revision !== revision.current || pending.current) return;
    const plan = analysis.plan;
    const available = new Set(scenario.rooms.filter(isAssignable).map((room) => room.number));
    const rooms = scenario.reservations.map(({ guest }) => plan[guest]);
    if (new Set(rooms).size !== rooms.length || rooms.some((number) => !available.has(number))) return;

    const changes = scenario.reservations.filter(({ guest, assigned_room }) => plan[guest] !== assigned_room).length;
    if (changes === 0) return;
    const reservations = scenario.reservations.map((item) => ({ ...item, assigned_room: plan[item.guest] }));
    invalidate();
    setScenario({ ...scenario, reservations });
    setAppliedChanges(changes);
  }

  function editMessage(guest: string, index: number, text: string) {
    if (!scenario || scenario.reservations.find((item) => item.guest === guest)?.messages[index]?.text === text) return;
    const reservations = scenario.reservations.map((item) => item.guest === guest ? {
      ...item,
      messages: item.messages.map((message, position) => position === index ? { ...message, text } : message),
    } : item);
    invalidate();
    setEvidence((previous) => {
      const next = new Map(previous);
      next.delete(guest);
      return next;
    });
    setScenario({ ...scenario, reservations });
  }

  return {
    scenario, health, loadError, evidence, analysis, appliedChanges, stage, problem,
    resetDemo, toggleRoom, assignGuest, applyPlan, editMessage,
    reload: () => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1); },
    analyze: () => { if (scenario) void run(scenario); },
  };
}
