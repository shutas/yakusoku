import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, CircleHelp, ClipboardCheck, DoorOpen, LoaderCircle, MessageSquareText, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, featureLabel, ordered } from './copy';
import { localized, problemText, questionText, useLanguage } from './language';
import type { Language } from './language';
import { bathroomLabel } from './RoomBoard';
import type { Analysis, Exclusion, Feature, Problem, Scenario, Stage } from './types';

interface Props {
  scenario: Scenario;
  result: Analysis | null;
  appliedChanges: number | null;
  problem: Problem | null;
  stage: Stage | null;
  inspectedRoom: string | null;
  inspectRoom: (room: string | null) => void;
  find: () => void;
  apply: () => void;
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
  if (language === 'ja') return result.checked + '件中' + result.valid + '件';
  return result.valid + ' of ' + result.checked + ' ' + (result.checked === 1 ? 'assignment' : 'assignments');
}

const featureNeed: Record<Feature, string> = { floor_3: 'the third floor', floor_9: 'the ninth floor', bathtub: 'a bathtub' };
const guaranteeLabel: Record<Feature, string> = { floor_3: 'third-floor', floor_9: 'ninth-floor', bathtub: 'bathtub' };

function AssignmentRow({ guest, current, destination, reason, issue, open }: {
  guest: string; current: string | null; destination: string | null; reason: string;
  issue?: boolean; open: (guest: string) => void;
}) {
  const { t, name } = useLanguage();
  const route = destination === null ? t('No room assigned', '未配室')
    : current === null ? t('Assign room ' + destination, destination + '号室に配室')
      : t('Room ' + current + ' to ' + destination, current + '号室から' + destination + '号室へ');

  return (
    <li className={'plan-row' + (current !== destination ? ' moved' : '') + (issue ? ' assignment-issue' : '')}>
      <button className="plan-guest" type="button" onClick={() => open(guest)}>
        <strong>{name(guest)}</strong><span>{reason}</span>
      </button>
      <span className="room-route" aria-label={route}>
        {(current !== null || destination !== null) && (
          <><span>{current ?? t('Unassigned', '未配室')}</span><ArrowRight size={14} /></>
        )}
        <strong>{destination ?? t('No room', '客室なし')}</strong>
      </span>
    </li>
  );
}

function Feasible({ result, scenario, apply, open }: {
  result: Analysis; scenario: Scenario; apply: () => void; open: (guest: string) => void;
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
      <Verdict tone="feasible" icon={<Check size={24} />} title={t('Valid room plan', '配室案が見つかりました')}
        label={changes > 0 ? t('Proposed', '提案') : t('Current assignments', '現在の配室')}>
        <p>{t(stats + (result.valid === 1 ? ' keeps' : ' keep') + ' every guarantee.', stats + 'の配室案がすべての確約を満たします。')}</p>
      </Verdict>
      <div className="decision-stats">
        <div><strong>{countKeeps}</strong><span>{t(countKeeps === 1 ? 'Guarantee kept' : 'Guarantees kept', '守れる確約')}</span></div>
        <div><strong>{changes}</strong><span>{t(changes === 1 ? 'Room change' : 'Room changes', '客室変更')}</span></div>
        <div className={unmet.length ? 'amber-stat' : ''}><strong>{unmet.length}</strong><span>{t(unmet.length === 1 ? 'Unmet preference' : 'Unmet preferences', '満たせない希望')}</span></div>
      </div>
      {moves.length > 0 && (
        <ul className="plan-list" aria-label={t('Proposed room assignments', '配室の提案')} key={result.revision}>
          {moves.map(({ guest, assigned_room }) => {
            const releaseTo = assigned_room === null ? undefined : proposedByRoom.get(assigned_room);
            const promises = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const reason = promises.length
              ? t('Keeps the ' + list(promises.map((item) => guaranteeLabel[item.feature])) + (promises.length === 1 ? ' guarantee' : ' guarantees'),
                list(promises.map((item) => localized(featureLabel[item.feature], language))) + 'の確約を守る')
              : releaseTo ? t('Frees ' + assigned_room + ' for ' + name(releaseTo), name(releaseTo) + '様に' + assigned_room + '号室を確保')
                : t('Uses an available room', '空いている客室を利用');
            return (
              <AssignmentRow key={guest} guest={guest} current={assigned_room} destination={plan[guest]} reason={reason} open={open} />
            );
          })}
        </ul>
      )}
      {unmet.map(({ guest, feature }) => (
        <button key={guest + ':' + feature} type="button" className="preference-note" onClick={() => open(guest)}>
          <TriangleAlert size={16} /><span>{t(name(guest) + '’s ' + featureLabel[feature][0].toLowerCase() + ' preference is unmet in this plan.',
            'この配室案では' + name(guest) + '様の「' + featureLabel[feature][1] + '」の希望を満たせません。')}</span><ArrowRight size={15} />
        </button>
      ))}
      {changes > 0 && (
        <div className="plan-actions">
          <button type="button" className="button button-primary" onClick={apply}>
            <Check size={17} /> {t('Apply plan', '配室案を適用')}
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
  const status = room.occupied ? t('Occupied', '利用中') : !room.available ? t('Out of service', '使用停止') : '';
  const reasons = (Object.keys(featureNeed) as Feature[]).flatMap((feature) => {
    const guests = item.misses.filter((miss) => miss.feature === feature).map((miss) => name(miss.guest));
    return guests.length ? [t(list(guests) + ' ' + (guests.length === 1 ? 'needs ' : 'need ') + featureNeed[feature] + '.',
      guests.join('・') + '様には' + featureLabel[feature][1] + 'の部屋が必要です。')] : [];
  });
  return (
    <div className="exclusion-copy">
      <strong>{t('Room ' + room.number, room.number + '号室')}</strong>
      <span>{t('Floor ' + room.floor, room.floor + '階')} · {bathroomLabel(room.bathroom, language)}{status && ' · ' + status}</span>
      {reasons.length > 0 && <p>{reasons.join(language === 'en' ? ' ' : '')}</p>}
    </div>
  );
}

function Blocked({ result, scenario, inspectedRoom, inspectRoom, open, reopen }: {
  result: Analysis; scenario: Scenario; inspectedRoom: string | null; inspectRoom: (room: string | null) => void;
  open: (guest: string) => void; reopen: (room: string) => void;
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
    ? t(name(conflict.guests[0]) + ' has no eligible room.', name(conflict.guests[0]) + '様の条件を満たす客室がありません。')
    : t('Only ' + count(conflict.rooms.length, 'room') + ' ' + (conflict.rooms.length === 1 ? 'qualifies' : 'qualify') + ' for these ' + count(conflict.guests.length, 'guest') + '.',
      conflict.guests.length + '名に対して、条件を満たす客室は' + conflict.rooms.length + '室です。');

  return (
    <>
      <Verdict tone="blocked" icon={<ShieldAlert size={23} />} label={t('Shortfall of ' + conflict.shortfall, conflict.shortfall + '室不足')}
        title={fallback ? t('Best available plan', '現在の最善案') : t('No valid plan', '配室案が見つかりません')}>
        <p>{proof}</p>
      </Verdict>
      {assignments.length > 0 && (
        <ul className="plan-list fallback-list" aria-label={fallback
          ? t('Best available assignments', '現在の最善の配室案') : t('Affected guests', '影響を受ける宿泊者')}>
          {assignments.map(({ guest, assigned_room }) => {
            const issue = affected.get(guest);
            const destination = fallback ? fallback[guest] : issue?.room ?? null;
            const missed = issue?.missed_guarantees ?? [];
            const guaranteed = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const missedLabels = list(missed.map((feature) => localized(featureLabel[feature], language)));
            const reason = missed.length ? t(
              (missed.length === 1 ? 'Unmet guarantee' : 'Unmet guarantees') + ' · ' + missedLabels, '守れない確約 · ' + missedLabels,
            ) : destination === null ? t('No room available', 'ご案内できる客室なし')
              : guaranteed.length ? t(
                'Keeps the ' + list(guaranteed.map((item) => guaranteeLabel[item.feature])) + (guaranteed.length === 1 ? ' guarantee' : ' guarantees'),
                list(guaranteed.map((item) => localized(featureLabel[item.feature], language))) + 'の確約を守る',
              ) : assigned_room === destination ? t('Keeps the current room', '現在の配室のまま')
                : t('Uses an available room', '空いている客室を利用');
            return (
              <AssignmentRow key={guest} guest={guest} current={assigned_room} destination={destination}
                reason={reason} issue={Boolean(issue)} open={open} />
            );
          })}
        </ul>
      )}
      <button type="button" className="conflict-heading" aria-expanded={detailsOpen} aria-controls="conflict-details"
        onClick={() => {
          if (detailsOpen) inspectRoom(null);
          setShowDetails(!detailsOpen);
        }}>
        <strong>{t('Room eligibility details', '客室の照合詳細')}</strong>
        <span>{statistics(result, language)} <ChevronDown size={14} /></span>
      </button>
      <div id="conflict-details" hidden={!detailsOpen}>
        <ul className="conflict-list" aria-label={t('Conflict eligibility', '競合している宿泊者の対象客室')}>
          {conflict.guests.map((guest) => {
            const rooms = eligible[guest];
            const guarantees = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
            const labels = list(guarantees.map((item) => localized(featureLabel[item.feature], language)));
            return (
              <li key={guest}>
                <button className="conflict-guest" type="button" onClick={() => open(guest)}>
                  <strong>{name(guest)}</strong>
                  <span>{guarantees.length ? t(labels + ' guaranteed', labels + 'を確約') : t('Any available room', '空室であれば可')}</span>
                  <span className="eligible-rooms">{rooms.length ? rooms.map((room) => <b key={room}>{room}</b>) : <span>{t('No rooms', '対象外')}</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {selected && (
          <div className="room-reasons">
            <div className="reason-controls" aria-label={t('Inspect room exclusions', '客室が対象外になる理由')}>
              {result.exclusions.map(({ room }) => (
                <button type="button" key={room} className="reason-control" aria-pressed={room === selected.room}
                  aria-label={t('Why room ' + room + '?', room + '号室の条件を確認')} onClick={() => inspectRoom(room)}>{room}</button>
              ))}
            </div>
            <ExclusionDetail item={selected} scenario={scenario} />
          </div>
        )}
      </div>
      <div className="conflict-actions">
        <button type="button" className="button button-quiet" onClick={() => open(conflict.guests[0])}>
          <MessageSquareText size={16} /> {t('Inspect promises', '確約の根拠を表示')}
        </button>
        {suggestion && !showReopen && (
          <button type="button" className="text-button" onClick={() => setShowReopen(true)}>
            {t('Check whether ' + suggestion.room + ' can reopen', suggestion.room + '号室を再開した場合を確認')} <ArrowRight size={15} />
          </button>
        )}
      </div>
      {suggestion && showReopen && (
        <div className="reopen-panel">
          <span>{t('Reopening ' + suggestion.room + ' would allow a plan with ' + count(suggestion.changes, 'change') + '.',
            suggestion.room + '号室を再開すると、' + suggestion.changes + '件の変更で配室できます。')}</span>
          <button type="button" className="button button-primary" onClick={() => reopen(suggestion.room)}>
            <DoorOpen size={16} /> {t('Reopen ' + suggestion.room, suggestion.room + '号室を再開')}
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
          <Verdict tone="review" icon={<CircleHelp size={23} />} label={t('Clarification needed', '要確認')} title={questionText(question, language)}>
            <p>{t('Clarify ' + name(question.guest) + '’s correspondence before assigning rooms.',
              '配室する前に' + name(question.guest) + '様への返信内容を確認してください。')}</p>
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
  const { scenario, result, appliedChanges, problem, stage, find, open } = props;
  const affected = result?.affected_guests?.map(({ guest }) => name(guest)) ?? [];
  const affectedAnnouncement = affected.length > 0
    ? t(' The fallback calls for an apology to ' + list(affected) + '.', '代替案では' + list(affected.map((guest) => guest + '様')) + 'へのお詫びが必要です。')
    : '';
  const progress = stage === 'reading' ? t('Reading guest messages', '宿泊者のメッセージを分析中') : t('Checking room assignments', '配室を照合中');
  const appliedMessage = appliedChanges === null ? '' : t(
    count(appliedChanges, 'room assignment') + ' updated.',
    appliedChanges + '件の配室を更新しました。',
  );
  const announcement = stage ? progress : problem ? problemText(problem, language) : appliedChanges !== null
    ? t('Plan applied. ', '配室案を適用しました。') + appliedMessage : result?.status === 'feasible'
    ? t('Valid room plan. ' + statistics(result, language) + '. ' + count(result.changes!, 'room change') + '.',
      '配室案が見つかりました。変更は' + result.changes + '件です。')
    : result?.status === 'blocked' ? t((result.fallback_plan ? 'Best available plan.' : 'No valid plan.') +
      ' Shortfall of ' + result.conflict?.shortfall + '.', result.conflict?.shortfall + '室不足しています。') + affectedAnnouncement
      : result?.status === 'review' ? result.questions.map((item) => questionText(item, language)).join(' ')
        : t('Ready to check assignments.', '配室確認の準備ができました。');

  return (
    <section className="panel decision" aria-labelledby="decision-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><ClipboardCheck size={20} /></span>
          <h2 id="decision-heading">{t('Assignment check', '配室の確認')}</h2>
        </div>
        <button type="button" className="button button-primary find-button" onClick={find} disabled={Boolean(stage)}>
          {stage && <LoaderCircle size={16} className="spin" />}
          {stage ? t('Checking…', '確認中…') : t('Check assignments', '配室を確認')}
        </button>
      </header>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      <div className="decision-body" aria-busy={Boolean(stage)} hidden={!stage && !problem && !result && appliedChanges === null}>
        {stage ? (
          <Verdict tone="ready" icon={<LoaderCircle className="spin" size={23} />} label={t('Analysis in progress', '分析中')} title={progress}>
            <p>{stage === 'reading' ? t('Checking the correspondence for confirmed promises.', 'やり取りから確約した条件を探しています。')
              : t('Testing the available rooms against the guarantees.', '確約した条件を空室が満たすか確認しています。')}</p>
          </Verdict>
        ) : problem ? (
          <>
            <Verdict tone="blocked" icon={<TriangleAlert size={23} />}
              label={t('Analysis paused', '分析を保留中')} title={t('Couldn’t complete the analysis', '分析を完了できませんでした')}>
              <p>{problemText(problem, language)}</p>
            </Verdict>
            {language === 'en' && problem.fields && <ul className="error-fields">{problem.fields.map((field) => <li key={field.path}>{field.path} · {field.message}</li>)}</ul>}
            {problem.retry && <div className="conflict-actions">
              <button type="button" className="button button-quiet" onClick={find}>{t('Retry', '再試行')}</button>
            </div>}
          </>
        ) : appliedChanges !== null ? (
          <Verdict tone="feasible" icon={<Check size={24} />} label={t('Room board', '客室一覧')} title={t('Plan applied', '配室案を適用しました')}>
            <p>{appliedMessage}</p>
          </Verdict>
        ) : result?.status === 'feasible' ? (
          <Feasible result={result} scenario={scenario} apply={props.apply} open={open} />
        ) : result?.status === 'blocked' ? (
          <Blocked key={result.revision} result={result} scenario={scenario} open={open} reopen={props.reopen}
            inspectedRoom={props.inspectedRoom} inspectRoom={props.inspectRoom} />
        ) : result?.status === 'review' && <Review result={result} open={open} />}
      </div>
    </section>
  );
}
