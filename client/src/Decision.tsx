import { useState } from 'react';
import { ArrowRight, Check, CircleHelp, ClipboardCheck, DoorOpen, FlaskConical, GitCompareArrows, LoaderCircle, MessageSquareText, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, featureLabel, ordered } from './copy';
import { localized, problemText, questionText, useLanguage } from './language';
import type { Language } from './language';
import { bathroomLabel, isAssignable } from './RoomBoard';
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
  const { t, name } = useLanguage();
  const occupants = new Set(scenario.reservations.map((item) => item.assigned_room));
  const closed = new Set(scenario.rooms.filter((room) => !room.available).map((room) => room.number));
  const displaced = scenario.reservations.filter((item) => closed.has(item.assigned_room));
  const availableEmpty = scenario.rooms.filter((room) => isAssignable(room) && !occupants.has(room.number));
  const guest = displaced[0];
  const empty = availableEmpty[0];
  const guestName = guest ? name(guest.guest) : '';
  const title = guest && empty ? t('Can ' + guestName + ' take room ' + empty.number + '?', guestName + '様を' + empty.number + '号室にご案内できますか？') :
    guest ? t('Where can ' + guestName + ' stay tonight?', guestName + '様をどの部屋にご案内できますか？') :
      t('Can the current assignments stand?', '現在の仮配室をそのまま使えますか？');

  return (
    <>
      <Verdict tone="ready" icon={<CircleHelp size={23} />} label={guest
        ? t('Room ' + guest.assigned_room + ' is out of service', guest.assigned_room + '号室は使用停止中')
        : t('Ready to check', '配室確認の準備完了')} title={title}>
        <p>{t('Check the booking messages before moving an arrival.', '客室を変更する前に、予約時のやり取りを確認しましょう。')}</p>
      </Verdict>
      <div className="ready-stats">
        <div><strong>{displaced.length}</strong><span>{t(displaced.length === 1 ? 'Displaced guest' : 'Displaced guests', '客室変更が必要な宿泊者')}</span></div>
        <div><strong>{availableEmpty.length}</strong><span>{t(availableEmpty.length === 1 ? 'Empty room in service' : 'Empty rooms in service', '利用できる空室')}</span></div>
      </div>
      {guest && (
        <button type="button" className="text-button ready-thread" onClick={() => open(guest.guest)}>
          <MessageSquareText size={16} /> {t('Read ' + guestName + '’s messages', guestName + '様のメッセージを読む')} <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}

function statistics(result: Analysis, language: Language): string {
  if (language === 'ja') return result.checked + '件中' + result.valid + '件';
  return result.valid + ' of ' + result.checked + ' ' + (result.checked === 1 ? 'assignment' : 'assignments');
}

const featureNeed: Record<Feature, string> = { floor_3: 'the third floor', floor_9: 'the ninth floor', bathtub: 'a bathtub' };
const guaranteeLabel: Record<Feature, string> = { floor_3: 'third-floor', floor_9: 'ninth-floor', bathtub: 'bathtub' };

function Feasible({ result, scenario, compare, toggleCompare, open }: {
  result: Analysis; scenario: Scenario; compare: boolean; toggleCompare: () => void; open: (guest: string) => void;
}) {
  const { t, name, list, language } = useLanguage();
  const plan = result.plan!;
  const unmet = result.unmet!;
  const countKeeps = result.guarantees_kept!;
  const changes = result.changes!;
  const proposedByRoom = new Map(Object.entries(plan).map(([guest, room]) => [room, guest]));
  const stats = statistics(result, language);

  return (
    <>
      <Verdict tone="feasible" icon={<Check size={24} />} label={t('Proposed', '提案')} title={t('Valid room plan', '配室案が見つかりました')}>
        <p>{t(stats + (result.valid === 1 ? ' keeps' : ' keep') + ' every guarantee.', stats + 'の配室案がすべての確約を満たします。')}</p>
      </Verdict>
      <div className="decision-stats">
        <div><strong>{countKeeps}</strong><span>{t(countKeeps === 1 ? 'Guarantee kept' : 'Guarantees kept', '守れる確約')}</span></div>
        <div><strong>{changes}</strong><span>{t(changes === 1 ? 'Room change' : 'Room changes', '客室変更')}</span></div>
        <div className={unmet.length ? 'amber-stat' : ''}><strong>{unmet.length}</strong><span>{t(unmet.length === 1 ? 'Unmet preference' : 'Unmet preferences', '満たせない希望')}</span></div>
      </div>
      <ul className="plan-list" aria-label={t('Proposed room assignments', '配室の提案')} key={result.revision}>
        {ordered(scenario.reservations).map(({ guest, assigned_room }) => {
          const destination = plan[guest];
          const moved = assigned_room !== destination;
          const releaseTo = proposedByRoom.get(assigned_room);
          const promises = result.commitments.filter((item) => item.guest === guest && item.state === 'guaranteed');
          const reason = !moved ? t('Keeps the tentative booking', '仮配室のまま') : promises.length
            ? t('Keeps the ' + list(promises.map((item) => guaranteeLabel[item.feature])) + (promises.length === 1 ? ' guarantee' : ' guarantees'),
              list(promises.map((item) => localized(featureLabel[item.feature], language))) + 'の確約を守る')
            : releaseTo ? t('Frees ' + assigned_room + ' for ' + name(releaseTo), name(releaseTo) + '様に' + assigned_room + '号室を確保')
              : t('Uses an available room', '空いている客室を利用');
          return (
            <li className={'plan-row' + (moved ? ' moved' : '')} key={guest}>
              <button className="plan-guest" type="button" onClick={() => open(guest)}>
                <strong>{name(guest)}</strong><span>{reason}</span>
              </button>
              <span className="room-route" aria-label={t('Room ' + assigned_room + ' to ' + destination, assigned_room + '号室から' + destination + '号室へ')}>
                <span>{assigned_room}</span><ArrowRight size={14} /><strong>{destination}</strong>
              </span>
            </li>
          );
        })}
      </ul>
      {unmet.map(({ guest, feature }) => (
        <button key={guest + ':' + feature} type="button" className="preference-note" onClick={() => open(guest)}>
          <TriangleAlert size={16} /><span>{t(name(guest) + '’s ' + featureLabel[feature][0].toLowerCase() + ' preference is unmet.',
            name(guest) + '様の「' + featureLabel[feature][1] + '」の希望を満たせません。')}</span><ArrowRight size={15} />
        </button>
      ))}
      <button type="button" className="text-button compare-button" aria-pressed={compare} onClick={toggleCompare}>
        <GitCompareArrows size={17} /> {t('Compare with original', '仮配室と比較')}
      </button>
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
  result: Analysis; scenario: Scenario; inspectedRoom: string | null; inspectRoom: (room: string) => void;
  open: (guest: string) => void; reopen: (room: string) => void;
}) {
  const { t, name, list, language } = useLanguage();
  const [showReopen, setShowReopen] = useState(false);
  const conflict = result.conflict!;
  const eligible = result.eligible!;
  const selected = result.exclusions.find((item) => item.room === inspectedRoom)
    ?? result.exclusions.find((item) => item.available && !conflict.rooms.includes(item.room))
    ?? result.exclusions[0];
  const affected = result.affected_guests ?? [];
  const suggestion = result.suggestion;
  const proof = conflict.rooms.length === 0 && conflict.guests.length === 1
    ? t(name(conflict.guests[0]) + ' has no eligible room.', name(conflict.guests[0]) + '様の条件を満たす客室がありません。')
    : t('Only ' + count(conflict.rooms.length, 'room') + ' ' + (conflict.rooms.length === 1 ? 'qualifies' : 'qualify') + ' for these ' + count(conflict.guests.length, 'guest') + '.',
      conflict.guests.length + '名に対して、条件を満たす客室は' + conflict.rooms.length + '室です。');

  return (
    <>
      <Verdict tone="blocked" icon={<ShieldAlert size={23} />} label={t('Shortfall of ' + conflict.shortfall, conflict.shortfall + '室不足')}
        title={t('No valid plan', '配室案が見つかりません')}>
        <p>{proof}</p>
      </Verdict>
      {affected.length > 0 && (
        <section className="apology-panel" aria-labelledby="apology-heading">
          <h4 id="apology-heading">{t('Guests to apologize to', 'お詫びが必要な宿泊者')}</h4>
          <p>{t('If you use the fallback that keeps the most guarantees.', '最も多くの確約を守れる代替案を選んだ場合。')}</p>
          <ul>
            {affected.map(({ guest, room, missed_guarantees }) => {
              const missed = list(missed_guarantees.map((feature) => localized(featureLabel[feature], language)));
              return (
                <li key={guest}>
                  <button type="button" className="apology-guest" onClick={() => open(guest)}>
                    <span><strong>{name(guest)}</strong>
                      {missed && <span>{t((missed_guarantees.length === 1 ? 'Unmet guarantee' : 'Unmet guarantees') + ' · ' + missed,
                        '守れない確約 · ' + missed)}</span>}
                    </span>
                    <span>{room === null ? t('No room in this fallback', 'ご案内できる客室なし') : t('Fallback room ' + room, '代替客室 ' + room + '号室')}</span>
                    <ArrowRight size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="conflict-heading"><h3>{conflict.guests.length === 1 ? t('Why no room qualifies', '条件を満たせない理由')
        : t('Competing for the same rooms', '同じ客室に希望が集中')}</h3><span>{statistics(result, language)}</span></div>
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
  const { scenario, result, problem, stage, find, runUncached, open } = props;
  const affected = result?.affected_guests?.map(({ guest }) => name(guest)) ?? [];
  const affectedAnnouncement = affected.length > 0
    ? t(' The fallback calls for an apology to ' + list(affected) + '.', '代替案では' + list(affected.map((guest) => guest + '様')) + 'へのお詫びが必要です。')
    : '';
  const progress = stage === 'reading' ? t('Reading guest messages', '宿泊者のメッセージを分析中') : t('Checking room assignments', '配室を照合中');
  const announcement = stage ? progress : problem ? problemText(problem, language) : result?.status === 'feasible'
    ? t('Valid room plan. ' + statistics(result, language) + '. ' + count(result.changes!, 'room change') + '.',
      '配室案が見つかりました。変更は' + result.changes + '件です。')
    : result?.status === 'blocked' ? t('No valid plan. Shortfall of ' + result.conflict?.shortfall + '.', result.conflict?.shortfall + '室不足しています。') + affectedAnnouncement
      : result?.status === 'review' ? result.questions.map((item) => questionText(item, language)).join(' ')
        : t('Ready to find a plan.', '配室確認の準備ができました。');

  return (
    <section className="panel decision" aria-labelledby="decision-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><ClipboardCheck size={20} /></span>
          <h2 id="decision-heading">{t('Tonight’s decision', '配室の提案')}</h2>
        </div>
        <div className="analysis-actions">
          {runUncached && (
            <button type="button" className="button button-quiet uncached-button" onClick={runUncached} disabled={Boolean(stage)}>
              <FlaskConical size={15} /> {t('Run uncached', '最初から分析')}
            </button>
          )}
          <button type="button" className="button button-primary find-button" onClick={find} disabled={Boolean(stage)}>
            {stage ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={16} />}
            {stage ? t('Analyzing…', '分析中…') : t('Find a plan', '配室を確認')}
          </button>
        </div>
      </header>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      <div className="decision-body" aria-busy={Boolean(stage)}>
        {stage ? (
          <Verdict tone="ready" icon={<LoaderCircle className="spin" size={23} />} label={t('Analysis in progress', '分析中')} title={progress}>
            <p>{stage === 'reading' ? t('Checking the correspondence for confirmed promises.', 'やり取りから確約した条件を探しています。')
              : t('Testing the available rooms against the guarantees.', '確約した条件を空室が満たすか確認しています。')}</p>
          </Verdict>
        ) : problem ? (
          <>
            <Verdict tone={problem.code === 'analysis_expired' ? 'review' : 'blocked'} icon={<TriangleAlert size={23} />}
              label={problem.code === 'analysis_expired' ? t('Analysis expired', '分析の有効期限切れ') : t('Analysis paused', '分析を保留中')}
              title={problem.code === 'unknown_sample' ? t('This thread needs live analysis', 'ライブ分析が必要です') :
                problem.code === 'analysis_expired' ? t('Read the messages again', 'メッセージを再分析') : t('Couldn’t complete the analysis', '分析を完了できませんでした')}>
              <p>{problemText(problem, language)}</p>
            </Verdict>
            {language === 'en' && problem.fields && <ul className="error-fields">{problem.fields.map((field) => <li key={field.path}>{field.path} · {field.message}</li>)}</ul>}
            <div className="conflict-actions">
              {problem.retry && <button type="button" className="button button-quiet" onClick={props.retry}>{t('Retry', '再試行')}</button>}
              {problem.rehearsal && <button type="button" className="button button-quiet" onClick={props.rehearse}>{t('Use rehearsal data', 'サンプルを使う')}</button>}
              {problem.live && <button type="button" className="button button-quiet" onClick={props.tryLive}>{t('Use live analysis', 'ライブで分析')}</button>}
              {problem.reset && <button type="button" className="button button-quiet" onClick={props.restore}>{t('Restore sample', 'サンプルに戻す')}</button>}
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
