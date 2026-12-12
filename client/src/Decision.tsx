import { useState } from 'react';
import { ArrowRight, Check, CircleHelp, ClipboardCheck, DoorOpen, FlaskConical, GitCompareArrows, LoaderCircle, MessageSquareText, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, featureLabel, ordered } from './copy';
import { bathroomLabel } from './RoomBoard';
import type { Analysis, Exclusion, Feature, Problem, Scenario, Stage } from './types';

interface Props {
  scenario: Scenario;
  result: Analysis | null;
  problem: Problem | null;
  stage: Stage | null;
  compare: boolean;
  inspectedRoom: string | null;
  inspectRoom: (room: string) => void;
  toggleCompare: () => void;
  find: () => void;
  runUncached?: () => void;
  retry: () => void;
  rehearse: () => void;
  tryLive: () => void;
  restore: () => void;
  open: (guest: string) => void;
  reopen: (room: string) => void;
}

function Verdict({ tone, icon, label, title, children }: {
  tone: string; icon: ReactNode; label: string; title: string; children?: ReactNode;
}) {
  return (
    <div className={'verdict ' + tone}>
      <span className="verdict-icon">{icon}</span>
      <div className="verdict-text"><span className="verdict-label">{label}</span><h3>{title}</h3>{children}</div>
    </div>
  );
}

function Ready({ scenario, open }: Pick<Props, 'scenario' | 'open'>) {
  const occupants = new Set(scenario.reservations.map((item) => item.assigned_room));
  const closed = new Set(scenario.rooms.filter((room) => !room.available).map((room) => room.number));
  const displaced = scenario.reservations.filter((item) => closed.has(item.assigned_room));
  const availableEmpty = scenario.rooms.filter((room) => room.available && !occupants.has(room.number));
  const guest = displaced[0];
  const empty = availableEmpty[0];
  const title = guest && empty ? 'Can ' + guest.guest + ' take room ' + empty.number + '?' :
    guest ? 'Where can ' + guest.guest + ' stay tonight?' : 'Can the current assignments stand?';

  return (
    <>
      <Verdict tone="ready" icon={<CircleHelp size={23} />} label={guest ? 'Room ' + guest.assigned_room + ' is out of service' : 'Ready to check'}
        title={title}>
        <p>Check the booking messages before moving an arrival.</p>
      </Verdict>
      <div className="ready-stats">
        <div><strong>{displaced.length}</strong><span>{displaced.length === 1 ? 'Displaced guest' : 'Displaced guests'}</span></div>
        <div><strong>{availableEmpty.length}</strong><span>{availableEmpty.length === 1 ? 'Empty room in service' : 'Empty rooms in service'}</span></div>
      </div>
      {guest && (
        <button type="button" className="text-button ready-thread" onClick={() => open(guest.guest)}>
          <MessageSquareText size={16} /> Read {guest.guest}’s messages <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}

function statistics(result: Analysis): string {
  return result.valid + ' of ' + result.checked + ' ' + (result.checked === 1 ? 'assignment' : 'assignments');
}

const featureNeed: Record<Feature, string> = { floor_9: 'the ninth floor', bathtub: 'a bathtub' };
const guaranteeLabel: Record<Feature, string> = { floor_9: 'ninth-floor', bathtub: 'bathtub' };
const list = new Intl.ListFormat('en', { type: 'conjunction' });

function Feasible({ result, scenario, compare, toggleCompare, open }: {
  result: Analysis; scenario: Scenario; compare: boolean; toggleCompare: () => void; open: (guest: string) => void;
}) {
  const plan = result.plan!;
  const unmet = result.unmet!;
  const countKeeps = result.guarantees_kept!;
  const changes = result.changes!;
  const proposedByRoom = new Map(Object.entries(plan).map(([guest, room]) => [room, guest]));

  return (
    <>
      <Verdict tone="feasible" icon={<Check size={24} />} label="Proposed" title="Valid room plan">
        <p>{statistics(result)} {result.valid === 1 ? 'keeps' : 'keep'} every guarantee.</p>
      </Verdict>
      <div className="decision-stats">
        <div><strong>{countKeeps}</strong><span>{countKeeps === 1 ? 'Guarantee kept' : 'Guarantees kept'}</span></div>
        <div><strong>{changes}</strong><span>{changes === 1 ? 'Room change' : 'Room changes'}</span></div>
        <div className={unmet.length ? 'amber-stat' : ''}><strong>{unmet.length}</strong><span>{unmet.length === 1 ? 'Unmet preference' : 'Unmet preferences'}</span></div>
      </div>
      <ul className="plan-list" aria-label="Proposed room assignments" key={result.revision}>
        {ordered(scenario.reservations).map(({ guest, assigned_room }) => {
          const destination = plan[guest];
          const moved = assigned_room !== destination;
          const releaseTo = proposedByRoom.get(assigned_room);
          const promises = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
          const reason = !moved ? 'Keeps the tentative booking' : promises.length
            ? 'Keeps the ' + list.format(promises.map((item) => guaranteeLabel[item.feature])) + (promises.length === 1 ? ' guarantee' : ' guarantees')
            : releaseTo ? 'Frees ' + assigned_room + ' for ' + releaseTo : 'Uses an available room';
          return (
            <li className={'plan-row' + (moved ? ' moved' : '')} key={guest}>
              <button className="plan-guest" type="button" onClick={() => open(guest)}>
                <strong>{guest}</strong><span>{reason}</span>
              </button>
              <span className="room-route" aria-label={'Room ' + assigned_room + ' to ' + destination}>
                <span>{assigned_room}</span><ArrowRight size={14} /><strong>{destination}</strong>
              </span>
            </li>
          );
        })}
      </ul>
      {unmet.map(({ guest, feature }) => (
        <button key={guest + ':' + feature} type="button" className="preference-note" onClick={() => open(guest)}>
          <TriangleAlert size={16} /><span>{guest}’s {featureLabel[feature].toLowerCase()} preference is unmet.</span><ArrowRight size={15} />
        </button>
      ))}
      <button type="button" className="text-button compare-button" aria-pressed={compare} onClick={toggleCompare}>
        <GitCompareArrows size={17} /> Compare with original
      </button>
    </>
  );
}

function ExclusionDetail({ item, scenario }: { item: Exclusion; scenario: Scenario }) {
  const room = scenario.rooms.find((room) => room.number === item.room);
  if (!room) return null;
  const reasons = (Object.keys(featureNeed) as Feature[]).flatMap((feature) => {
    const guests = item.misses.filter((miss) => miss.feature === feature).map((miss) => miss.guest);
    return guests.length ? [list.format(guests) + ' ' + (guests.length === 1 ? 'needs ' : 'need ') + featureNeed[feature] + '.'] : [];
  });
  return (
    <div className="exclusion-copy">
      <strong>Room {room.number}</strong>
      <span>Floor {room.floor} · {bathroomLabel(room)}{!item.available && ' · Out of service'}</span>
      {reasons.length > 0 && <p>{reasons.join(' ')}</p>}
    </div>
  );
}

function Blocked({ result, scenario, inspectedRoom, inspectRoom, open, reopen }: {
  result: Analysis; scenario: Scenario; inspectedRoom: string | null; inspectRoom: (room: string) => void;
  open: (guest: string) => void; reopen: (room: string) => void;
}) {
  const [showReopen, setShowReopen] = useState(false);
  const conflict = result.conflict!;
  const eligible = result.eligible!;
  const selected = result.exclusions.find((item) => item.room === inspectedRoom)
    ?? result.exclusions.find((item) => item.available && !conflict.rooms.includes(item.room))
    ?? result.exclusions[0];
  const suggestion = result.suggestion;
  const proof = conflict.rooms.length === 0 && conflict.guests.length === 1
    ? conflict.guests[0] + ' has no eligible room.'
    : 'Only ' + count(conflict.rooms.length, 'room') + ' ' + (conflict.rooms.length === 1 ? 'qualifies' : 'qualify') + ' for these ' + count(conflict.guests.length, 'guest') + '.';

  return (
    <>
      <Verdict tone="blocked" icon={<ShieldAlert size={23} />} label={'Shortfall of ' + conflict.shortfall} title="No valid plan">
        <p>{proof}</p>
      </Verdict>
      <div className="conflict-heading"><h3>{conflict.guests.length === 1 ? 'Why no room qualifies' : 'Competing for the same rooms'}</h3><span>{statistics(result)}</span></div>
      <ul className="conflict-list" aria-label="Conflict eligibility">
        {conflict.guests.map((name) => {
          const rooms = eligible[name];
          const guarantees = result.commitments.filter((item) => item.guest === name && item.state === 'guaranteed');
          return (
            <li key={name}>
              <button className="conflict-guest" type="button" onClick={() => open(name)}>
                <strong>{name}</strong>
                <span>{guarantees.length ? list.format(guarantees.map((item) => featureLabel[item.feature])) + ' guaranteed' : 'Any available room'}</span>
                <span className="eligible-rooms">{rooms.length ? rooms.map((room) => <b key={room}>{room}</b>) : <span>No rooms</span>}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {selected && (
        <div className="room-reasons">
          <div className="reason-controls" aria-label="Inspect room exclusions">
            {result.exclusions.map(({ room }) => (
              <button type="button" key={room} className="reason-control" aria-pressed={room === selected.room}
                aria-label={'Why room ' + room + '?'} onClick={() => inspectRoom(room)}>{room}</button>
            ))}
          </div>
          <ExclusionDetail item={selected} scenario={scenario} />
        </div>
      )}
      <div className="conflict-actions">
        <button type="button" className="button button-quiet" onClick={() => open(conflict.guests[0])}>
          <MessageSquareText size={16} /> Inspect promises
        </button>
        {suggestion && !showReopen && (
          <button type="button" className="text-button" onClick={() => setShowReopen(true)}>
            Check whether {suggestion.room} can reopen <ArrowRight size={15} />
          </button>
        )}
      </div>
      {suggestion && showReopen && (
        <div className="reopen-panel">
          <span>Reopening {suggestion.room} would allow a plan with {count(suggestion.changes, 'change')}.</span>
          <button type="button" className="button button-primary" onClick={() => reopen(suggestion.room)}>
            <DoorOpen size={16} /> Reopen {suggestion.room}
          </button>
        </div>
      )}
    </>
  );
}

function Review({ result, open }: { result: Analysis; open: (guest: string) => void }) {
  return (
    <div className="review-list">
      {result.questions.map((question) => (
        <div key={question.guest + ':' + question.feature}>
          <Verdict tone="review" icon={<CircleHelp size={23} />} label="Clarification needed" title={question.text}>
            <p>Clarify {question.guest}’s correspondence before assigning rooms.</p>
          </Verdict>
          <button type="button" className="text-button review-action" onClick={() => open(question.guest)}>
            <MessageSquareText size={16} /> Review {question.guest}’s messages <ArrowRight size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Decision(props: Props) {
  const { scenario, result, problem, stage, find, runUncached, open } = props;
  const progress = stage === 'reading' ? 'Reading guest messages' : 'Checking room assignments';
  const announcement = stage ? progress : problem ? problem.description : result?.status === 'feasible'
    ? 'Valid room plan. ' + statistics(result) + '. ' + count(result.changes!, 'room change') + '.'
    : result?.status === 'blocked' ? 'No valid plan. Shortfall of ' + result.conflict?.shortfall + '.'
      : result?.status === 'review' ? result.questions.map((item) => item.text).join(' ') : 'Ready to find a plan.';

  return (
    <section className="panel decision" aria-labelledby="decision-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><ClipboardCheck size={20} /></span>
          <div><h2 id="decision-heading">Tonight’s decision</h2><p>Room reassignment preview</p></div>
        </div>
        <div className="analysis-actions">
          {runUncached && (
            <button type="button" className="button button-quiet uncached-button" onClick={runUncached} disabled={Boolean(stage)}>
              <FlaskConical size={15} /> Run uncached
            </button>
          )}
          <button type="button" className="button button-primary find-button" onClick={find} disabled={Boolean(stage)}>
            {stage ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={16} />}{stage ? 'Analyzing…' : 'Find a plan'}
          </button>
        </div>
      </header>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      <div className="decision-body" aria-busy={Boolean(stage)}>
        {stage ? (
          <Verdict tone="ready" icon={<LoaderCircle className="spin" size={23} />} label="Analysis in progress" title={progress}>
            <p>{stage === 'reading' ? 'Checking the correspondence for confirmed promises.' : 'Testing the available rooms against the guarantees.'}</p>
          </Verdict>
        ) : problem ? (
          <>
            <Verdict tone={problem.code === 'analysis_expired' ? 'review' : 'blocked'} icon={<TriangleAlert size={23} />}
              label={problem.code === 'analysis_expired' ? 'Analysis expired' : 'Analysis paused'}
              title={problem.code === 'unknown_sample' ? 'This thread needs live analysis' :
                problem.code === 'analysis_expired' ? 'Read the messages again' : 'Couldn’t complete the analysis'}>
              <p>{problem.description}</p>
            </Verdict>
            {problem.fields && <ul className="error-fields">{problem.fields.map((field) => <li key={field.path}>{field.path} · {field.message}</li>)}</ul>}
            <div className="conflict-actions">
              {problem.retry && <button type="button" className="button button-quiet" onClick={props.retry}>Retry</button>}
              {problem.rehearsal && <button type="button" className="button button-quiet" onClick={props.rehearse}>Use rehearsal data</button>}
              {problem.live && <button type="button" className="button button-quiet" onClick={props.tryLive}>Use live analysis</button>}
              {problem.reset && <button type="button" className="button button-quiet" onClick={props.restore}>Restore sample</button>}
            </div>
          </>
        ) : result?.status === 'feasible' ? (
          <Feasible result={result} scenario={scenario} compare={props.compare} toggleCompare={props.toggleCompare} open={open} />
        ) : result?.status === 'blocked' ? (
          <Blocked key={result.revision} result={result} scenario={scenario} open={open} reopen={props.reopen}
            inspectedRoom={props.inspectedRoom} inspectRoom={props.inspectRoom} />
        ) : result?.status === 'review' ? <Review result={result} open={open} /> : <Ready scenario={scenario} open={open} />}
      </div>
    </section>
  );
}
