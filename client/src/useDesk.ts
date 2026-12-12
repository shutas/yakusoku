import { useEffect, useRef, useState } from 'react';
import { isAssignable } from './rooms';
import type { Analysis, AppliedPlan, Evidence, Health, Problem, Reservation, Scenario, Stage } from './types';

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

function preparePlan(scenario: Scenario | null, analysis: Analysis | null) {
  if (!scenario || !analysis || analysis.status === 'review') return null;
  const fallback = analysis.status === 'blocked';
  const plan = fallback ? analysis.fallback_plan : analysis.plan;
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return null;

  const available = new Set(scenario.rooms.filter(isAssignable).map((room) => room.number));
  const reservations: Reservation[] = [];
  let changes = 0;
  for (const reservation of scenario.reservations) {
    if (!Object.hasOwn(plan, reservation.guest)) return null;
    const room = plan[reservation.guest];
    const validDestination = room === null ? fallback : available.delete(room);
    if (!validDestination) return null;
    if (room !== reservation.assigned_room) changes += 1;
    reservations.push({ ...reservation, assigned_room: room });
  }
  return changes > 0 ? { reservations, changes, fallback } : null;
}

export function useDesk() {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [evidence, setEvidence] = useState(new Map<string, Evidence>());
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [appliedPlan, setAppliedPlan] = useState<AppliedPlan | null>(null);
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
    setAppliedPlan(null);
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
    setAppliedPlan(null);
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

  const preparedPlan = preparePlan(scenario, analysis);
  function applyPlan() {
    if (!scenario || !analysis || !preparedPlan || analysis.revision !== revision.current || pending.current) return;
    const { reservations, changes, fallback } = preparedPlan;
    invalidate();
    setScenario({ ...scenario, reservations });
    setAppliedPlan({ changes, fallback, affectedGuests: analysis.affected_guests ?? [] });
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
    scenario, health, loadError, evidence, analysis, appliedPlan, stage, problem,
    resetDemo, toggleRoom, assignGuest, applyPlan, canApply: preparedPlan !== null, editMessage,
    reload: () => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1); },
    analyze: () => { if (scenario) void run(scenario); },
  };
}
