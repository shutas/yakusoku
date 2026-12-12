import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, CircleHelp, ClipboardCheck, DoorOpen, LoaderCircle, MessageSquareText, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, featureLabel, japaneseRoomFeature, ordered } from './copy';
import { localized, problemText, questionText, useLanguage } from './language';
import type { Language } from './language';
import { bathroomLabel } from './RoomBoard';
import type { Analysis, AppliedPlan, Exclusion, Feature, Problem, Scenario, Stage } from './types';

interface Props {
  scenario: Scenario;
  result: Analysis | null;
  appliedPlan: AppliedPlan | null;
  problem: Problem | null;
  stage: Stage | null;
  inspectedRoom: string | null;
  inspectRoom: (room: string | null) => void;
  find: () => void;
  apply?: () => void;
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

function statistics(result: Analysis, language: Language): string {
  if (language === 'ja') return result.checked + '通り中' + result.valid + '通り';
  return result.valid + ' of ' + result.checked + ' ' + (result.checked === 1 ? 'assignment' : 'assignments');
}

const featureNeed: Record<Feature, string> = { floor_3: 'the third floor', floor_9: 'the ninth floor', bathtub: 'a bathtub' };
const guaranteeLabel: Record<Feature, string> = { floor_3: 'third-floor', floor_9: 'ninth-floor', bathtub: 'bathtub' };

function AssignmentRow({ guest, current, destination, reason, missed = [], open }: {
  guest: string; current?: string | null; destination: string | null; reason?: string;
  missed?: Feature[]; open: (guest: string) => void;
}) {
  const { t, name, list, language } = useLanguage();
  const missedLabels = list(missed.map((feature) => localized(featureLabel[feature], language)));
  const warning = missed.length ? t(
    (missed.length === 1 ? 'Unmet guarantee' : 'Unmet guarantees') + ' · ' + missedLabels, '守れない確約（' + missedLabels + '）',
  ) : destination === null ? t('No room available', '客室が足りません') : null;
  let route = t('No room assigned', 'ご案内できる客室なし');
  if (destination !== null) {
    if (current === undefined) route = t('Room ' + destination, destination + '号室');
    else if (current === null) route = t('Assign room ' + destination, destination + '号室に割り当て');
    else route = t('Room ' + current + ' to ' + destination, current + '号室から' + destination + '号室へ');
  }
  const moved = current !== undefined && current !== destination;

  return (
    <li className={'plan-row' + (moved ? ' moved' : '') + (warning ? ' assignment-issue' : '')}>
      <button className="plan-guest" type="button" onClick={() => open(guest)}>
        <strong>{name(guest)}</strong><span>{warning ?? reason}</span>
      </button>
      <span className="room-route" aria-label={route}>
        {current !== undefined && (current !== null || destination !== null) && (
          <><span>{current ?? t('Unassigned', '部屋未定')}</span><ArrowRight size={14} /></>
        )}
        <strong>{destination ?? t('No room', '案内先なし')}</strong>
      </span>
    </li>
  );
}

function Feasible({ result, scenario, apply, open }: {
  result: Analysis; scenario: Scenario; apply?: () => void; open: (guest: string) => void;
}) {
  const { t, name, list, language } = useLanguage();
  const plan = result.plan!;
  const unmet = result.unmet!;
  const countKeeps = result.guarantees_kept!;
  const changes = result.changes!;
  const moves = ordered(scenario.reservations.filter(({ guest, assigned_room }) => plan[guest] !== assigned_room));
  const proposedByRoom = new Map(Object.entries(plan).map(([guest, room]) => [room, guest]));
  const stats = statistics(result, language);

  return (
    <>
      <Verdict tone="feasible" icon={<Check size={24} />}
        title={t('Valid room plan', changes > 0 ? '確約を守れる部屋割り' : '今の部屋割りで案内できます')}
        label={changes > 0 ? t('Proposed', '部屋割り案') : t('Current assignments', '現在の部屋割り')}>
        <p>{t(stats + (result.valid === 1 ? ' keeps' : ' keep') + ' every guarantee.', stats + 'で、すべての確約を守れます。')}</p>
      </Verdict>
      <div className="decision-stats">
        <div><strong>{countKeeps}</strong><span>{t(countKeeps === 1 ? 'Guarantee kept' : 'Guarantees kept', '守れる確約')}</span></div>
        <div><strong>{changes}</strong><span>{t(changes === 1 ? 'Room change' : 'Room changes', '部屋の変更')}</span></div>
        <div className={unmet.length ? 'amber-stat' : ''}><strong>{unmet.length}</strong><span>{t(unmet.length === 1 ? 'Unmet preference' : 'Unmet preferences', '対応できない希望')}</span></div>
      </div>
      {moves.length > 0 && (
        <ul className="plan-list" aria-label={t('Proposed room assignments', '部屋の変更案')} key={result.revision}>
          {moves.map(({ guest, assigned_room }) => {
            const releaseTo = assigned_room === null ? undefined : proposedByRoom.get(assigned_room);
            const promises = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const reason = promises.length
              ? t('Keeps the ' + list(promises.map((item) => guaranteeLabel[item.feature])) + (promises.length === 1 ? ' guarantee' : ' guarantees'),
                '確約どおり（' + list(promises.map((item) => localized(featureLabel[item.feature], language))) + '）')
              : releaseTo ? t('Frees ' + assigned_room + ' for ' + name(releaseTo), name(releaseTo) + '様用に' + assigned_room + '号室を空ける')
                : t('Uses an available room', '利用できる客室に割り当て');
            return (
              <AssignmentRow key={guest} guest={guest} current={assigned_room} destination={plan[guest]} reason={reason} open={open} />
            );
          })}
        </ul>
      )}
      {unmet.map(({ guest, feature }) => (
        <button key={guest + ':' + feature} type="button" className="preference-note" onClick={() => open(guest)}>
          <TriangleAlert size={16} /><span>{t(name(guest) + '’s ' + featureLabel[feature][0].toLowerCase() + ' preference is unmet in this plan.',
            'この案では、' + name(guest) + '様のご希望（' + featureLabel[feature][1] + '）に沿えません。')}</span><ArrowRight size={15} />
        </button>
      ))}
      {apply && (
        <div className="plan-actions">
          <button type="button" className="button button-primary" onClick={apply}>
            <Check size={17} /> {t('Apply plan', 'この部屋割りに変更')}
          </button>
        </div>
      )}
    </>
  );
}

function ExclusionDetail({ item, scenario }: { item: Exclusion; scenario: Scenario }) {
  const { t, name, list, language } = useLanguage();
  const room = scenario.rooms.find((room) => room.number === item.room);
  if (!room) return null;
  const status = room.occupied ? t('Occupied', '滞在中') : !room.available ? t('Out of service', '利用停止中') : '';
  const separator = t(' · ', '・');
  const reasons = (Object.keys(featureNeed) as Feature[]).flatMap((feature) => {
    const guests = item.misses.filter((miss) => miss.feature === feature).map((miss) => name(miss.guest));
    return guests.length ? [t(list(guests) + ' ' + (guests.length === 1 ? 'needs ' : 'need ') + featureNeed[feature] + '.',
      list(guests.map((guest) => guest + '様')) + 'には' + japaneseRoomFeature[feature] + 'を確約しています。')] : [];
  });
  return (
    <div className="exclusion-copy">
      <strong>{t('Room ' + room.number, room.number + '号室')}</strong>
      <span>{t('Floor ' + room.floor, room.floor + '階')}{separator}{bathroomLabel(room.bathroom, language)}{status && separator + status}</span>
      {reasons.length > 0 && <p>{reasons.join(t(' ', '\n'))}</p>}
    </div>
  );
}

function Blocked({ result, scenario, inspectedRoom, inspectRoom, apply, open, reopen }: {
  result: Analysis; scenario: Scenario; inspectedRoom: string | null; inspectRoom: (room: string | null) => void;
  apply?: () => void; open: (guest: string) => void; reopen: (room: string) => void;
}) {
  const { t, name, list, language } = useLanguage();
  const [showReopen, setShowReopen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const detailsOpen = showDetails || inspectedRoom !== null;
  const conflict = result.conflict!;
  const eligible = result.eligible!;
  const selected = result.exclusions.find((item) => item.room === inspectedRoom)
    ?? result.exclusions.find((item) => item.available && !conflict.rooms.includes(item.room))
    ?? result.exclusions[0];
  const fallback = result.fallback_plan;
  const affected = new Map((result.affected_guests ?? []).map((item) => [item.guest, item]));
  const assignments = ordered(fallback ? scenario.reservations : scenario.reservations.filter(({ guest }) => affected.has(guest)));
  const suggestion = result.suggestion;
  const proof = conflict.rooms.length === 0 && conflict.guests.length === 1
    ? t(name(conflict.guests[0]) + ' has no eligible room.', name(conflict.guests[0]) + '様をご案内できる客室がありません。')
    : t('Only ' + count(conflict.rooms.length, 'room') + ' ' + (conflict.rooms.length === 1 ? 'qualifies' : 'qualify') + ' for these ' + count(conflict.guests.length, 'guest') + '.',
      '対象の' + conflict.guests.length + '名に対し、条件に合う客室は' + conflict.rooms.length + '室しかありません。');

  return (
    <>
      <Verdict tone="blocked" icon={<ShieldAlert size={23} />}
        label={t('Shortfall of ' + conflict.shortfall, '条件に合う客室が' + conflict.shortfall + '室不足')}
        title={fallback ? t('Best available plan', '代わりの部屋割り案') : t('No valid plan', '条件に合う部屋割りがありません')}>
        <p>{proof}</p>
      </Verdict>
      {assignments.length > 0 && (
        <ul className="plan-list fallback-list" aria-label={fallback
          ? t('Best available assignments', '代わりの部屋割り案') : t('Affected guests', '影響を受ける宿泊者')}>
          {assignments.map(({ guest, assigned_room }) => {
            const issue = affected.get(guest);
            const destination = (fallback ? fallback[guest] : issue?.room) ?? null;
            const guaranteed = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const reason = guaranteed.length
              ? t(
                'Keeps the ' + list(guaranteed.map((item) => guaranteeLabel[item.feature])) + (guaranteed.length === 1 ? ' guarantee' : ' guarantees'),
                '確約どおり（' + list(guaranteed.map((item) => localized(featureLabel[item.feature], language))) + '）',
              )
              : assigned_room === destination ? t('Keeps the current room', '部屋の変更なし')
                : t('Uses an available room', '利用できる客室に割り当て');
            return (
              <AssignmentRow key={guest} guest={guest} current={assigned_room} destination={destination}
                reason={reason} missed={issue?.missed_guarantees} open={open} />
            );
          })}
        </ul>
      )}
      <button type="button" className="conflict-heading" aria-expanded={detailsOpen} aria-controls="conflict-details"
        onClick={() => {
          if (detailsOpen) inspectRoom(null);
          setShowDetails(!detailsOpen);
        }}>
        <strong>{t('Room eligibility details', '客室の候補と理由')}</strong>
        <span>{statistics(result, language)} <ChevronDown size={14} /></span>
      </button>
      <div id="conflict-details" hidden={!detailsOpen}>
        <ul className="conflict-list" aria-label={t('Conflict eligibility', '宿泊者ごとの客室候補')}>
          {conflict.guests.map((guest) => {
            const rooms = eligible[guest];
            const guarantees = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const labels = list(guarantees.map((item) => localized(featureLabel[item.feature], language)));
            return (
              <li key={guest}>
                <button className="conflict-guest" type="button" onClick={() => open(guest)}>
                  <strong>{name(guest)}</strong>
                  <span>{guarantees.length ? t(labels + ' guaranteed', labels + '（確約）') : t('Any available room', '客室の条件なし')}</span>
                  <span className="eligible-rooms">{rooms.length ? rooms.map((room) => <b key={room}>{room}</b>) : <span>{t('No rooms', '候補なし')}</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {selected && (
          <div className="room-reasons">
            <div className="reason-controls" aria-label={t('Inspect room exclusions', '部屋番号から理由を確認')}>
              {result.exclusions.map(({ room }) => (
                <button type="button" key={room} className="reason-control" aria-pressed={room === selected.room}
                  aria-label={t('Why room ' + room + '?', room + '号室の案内可否を確認')} onClick={() => inspectRoom(room)}>{room}</button>
              ))}
            </div>
            <ExclusionDetail item={selected} scenario={scenario} />
          </div>
        )}
      </div>
      <div className="conflict-actions">
        <button type="button" className="button button-quiet" onClick={() => open(conflict.guests[0])}>
          <MessageSquareText size={16} /> {t('Inspect promises', 'やり取りを確認')}
        </button>
        {suggestion && !showReopen && (
          <button type="button" className="text-button" onClick={() => setShowReopen(true)}>
            {t('Check whether ' + suggestion.room + ' can reopen', suggestion.room + '号室が使える場合を見る')} <ArrowRight size={15} />
          </button>
        )}
      </div>
      {suggestion && showReopen && (
        <div className="reopen-panel">
          <span>{t('Reopening ' + suggestion.room + ' would allow a plan with ' + count(suggestion.changes, 'change') + '.',
            suggestion.room + '号室が使えれば、' + (suggestion.changes === 0 ? '部屋を変えずに' : suggestion.changes + '件の割り当てを変えて') + 'すべての確約を守れます。')}</span>
          <button type="button" className="button button-primary" onClick={() => reopen(suggestion.room)}>
            <DoorOpen size={16} /> {t('Reopen ' + suggestion.room, suggestion.room + '号室を利用可にする')}
          </button>
        </div>
      )}
      {apply && (
        <div className="plan-actions">
          <button type="button" className="button button-primary" onClick={apply}>
            <Check size={17} /> {t('Apply best available plan', 'この案で部屋割りを変更')}
          </button>
        </div>
      )}
    </>
  );
}

function Review({ result, open }: { result: Analysis; open: (guest: string) => void }) {
  const { t, name, language } = useLanguage();
  return (
    <div className="review-list">
      {result.questions.map((question) => (
        <div key={question.guest + ':' + question.feature}>
          <Verdict tone="review" icon={<CircleHelp size={23} />} label={t('Clarification needed', '返信内容の確認が必要')} title={questionText(question, language)}>
            <p>{t('Clarify ' + name(question.guest) + '’s correspondence before assigning rooms.',
              '部屋割りを決める前に、' + name(question.guest) + '様とのやり取りを確認してください。')}</p>
          </Verdict>
          <button type="button" className="text-button review-action" onClick={() => open(question.guest)}>
            <MessageSquareText size={16} /> {t('Review ' + name(question.guest) + '’s messages', name(question.guest) + '様のメッセージを確認')} <ArrowRight size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Decision(props: Props) {
  const { t, language, list, name } = useLanguage();
  const { scenario, result, appliedPlan, problem, stage, find, open } = props;
  const affected = result?.affected_guests?.map(({ guest }) => name(guest)) ?? [];
  const affectedAnnouncement = affected.length > 0
    ? t(' The fallback calls for an apology to ' + list(affected) + '.', 'この案でご案内する場合は、' + list(affected.map((guest) => guest + '様')) + 'へのお詫びが必要です。')
    : '';
  const progress = stage === 'reading' ? t('Reading guest messages', 'メッセージを読み取っています') : t('Checking room assignments', '条件に合う客室を探しています');
  const appliedTitle = appliedPlan?.fallback
    ? t('Best available plan applied', '代わりの部屋割りに変更しました')
    : t('Plan applied', '部屋割りを更新しました');
  const appliedMessage = appliedPlan ? t(
    count(appliedPlan.changes, 'room assignment') + ' updated.',
    appliedPlan.changes + '名の客室の割り当てを変更しました。',
  ) : '';
  const followUp = appliedPlan?.affectedGuests.map(({ guest }) => name(guest)) ?? [];
  const followUpAnnouncement = followUp.length ? t(' Follow up with ' + list(followUp) + '.',
    list(followUp.map((guest) => guest + '様')) + 'への対応が必要です。') : '';
  const announcement = stage ? progress : problem ? problemText(problem, language) : appliedPlan
    ? appliedTitle + t('. ', '。') + appliedMessage + followUpAnnouncement : result?.status === 'feasible'
    ? t('Valid room plan. ' + statistics(result, language) + '. ' + count(result.changes!, 'room change') + '.',
      'すべての確約を守れる部屋割りです。' + (result.changes === 0 ? '部屋の変更は不要です。' : '部屋の変更は' + result.changes + '件です。'))
    : result?.status === 'blocked' ? t((result.fallback_plan ? 'Best available plan.' : 'No valid plan.') +
      ' Shortfall of ' + result.conflict?.shortfall + '.', '条件に合う客室が' + result.conflict?.shortfall + '室足りません。') + affectedAnnouncement
      : result?.status === 'review' ? result.questions.map((item) => questionText(item, language)).join(' ')
        : t('Ready to check assignments.', '部屋割りを確認できます。');

  return (
    <section className="panel decision" aria-labelledby="decision-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><ClipboardCheck size={20} /></span>
          <h2 id="decision-heading">{t('Assignment check', '部屋割りの確認')}</h2>
        </div>
        <button type="button" className="button button-primary find-button" onClick={find} disabled={Boolean(stage)}>
          {stage && <LoaderCircle size={16} className="spin" />}
          {stage ? t('Checking…', '確認中…') : t('Check assignments', '部屋割りを確認')}
        </button>
      </header>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      <div className="decision-body" aria-busy={Boolean(stage)} hidden={!stage && !problem && !result && !appliedPlan}>
        {stage ? (
          <Verdict tone="ready" icon={<LoaderCircle className="spin" size={23} />} label={t('Analysis in progress', '確認中')} title={progress}>
            <p>{stage === 'reading' ? t('Checking the correspondence for confirmed promises.', '予約時のやり取りから確約と希望を確認しています。')
              : t('Testing the available rooms against the guarantees.', '確約を守れる部屋割りを確認しています。')}</p>
          </Verdict>
        ) : problem ? (
          <>
            <Verdict tone="blocked" icon={<TriangleAlert size={23} />}
              label={t('Analysis paused', 'エラー')} title={t('Couldn’t complete the analysis', '部屋割りを確認できませんでした')}>
              <p>{problemText(problem, language)}</p>
            </Verdict>
            {language === 'en' && problem.fields && <ul className="error-fields">{problem.fields.map((field) => <li key={field.path}>{field.path} · {field.message}</li>)}</ul>}
            {problem.retry && <div className="conflict-actions">
              <button type="button" className="button button-quiet" onClick={find}>{t('Retry', 'もう一度確認')}</button>
            </div>}
          </>
        ) : appliedPlan ? (
          <>
            <Verdict tone={appliedPlan.fallback ? 'blocked' : 'feasible'}
              icon={appliedPlan.fallback ? <ShieldAlert size={23} /> : <Check size={24} />}
              label={appliedPlan.fallback ? t('Follow-up needed', '対応が必要') : t('Room board', '客室一覧')} title={appliedTitle}>
              <p>{appliedMessage}</p>
            </Verdict>
            {appliedPlan.affectedGuests.length > 0 && (
              <ul className="plan-list fallback-list" aria-label={t('Guests needing follow-up', '対応が必要な宿泊者')}>
                {ordered(appliedPlan.affectedGuests).map(({ guest, room, missed_guarantees }) => (
                  <AssignmentRow key={guest} guest={guest} destination={room} missed={missed_guarantees} open={open} />
                ))}
              </ul>
            )}
          </>
        ) : result?.status === 'feasible' ? (
          <Feasible result={result} scenario={scenario} apply={props.apply} open={open} />
        ) : result?.status === 'blocked' ? (
          <Blocked key={result.revision} result={result} scenario={scenario} apply={props.apply} open={open} reopen={props.reopen}
            inspectedRoom={props.inspectedRoom} inspectRoom={props.inspectRoom} />
        ) : result?.status === 'review' && <Review result={result} open={open} />}
      </div>
    </section>
  );
}
