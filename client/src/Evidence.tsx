import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, CircleHelp, Clock3, FileText, MessageSquareText, Pencil, ShieldCheck, X } from 'lucide-react';
import { chikaRequest, conditionalReply, eventLabel, featureLabel, guaranteedReply, messageLanguage, ordered, shownMessage, sourceLabel, stateLabel } from './copy';
import { localized, questionText, useLanguage } from './language';
import type { Commitment, Evidence, Message, Question, Reservation, Scenario } from './types';

export function CommitmentChip({ item }: { item: Commitment }) {
  const { language } = useLanguage();
  const Icon = { guaranteed: ShieldCheck, requested: Clock3, released: FileText, unclear: CircleHelp }[item.state];
  return <span className={'commitment-chip ' + item.state}><Icon size={13} />
    {localized(featureLabel[item.feature], language)} · {localized(stateLabel[item.state], language)}
  </span>;
}

interface GuestProps {
  scenario: Scenario;
  evidence: Map<string, Evidence>;
  conflict: string[];
  open: (name: string) => void;
}

export function Guests({ scenario, evidence, conflict, open }: GuestProps) {
  const { t, name } = useLanguage();
  const { reservations: guests, rooms } = scenario;
  const closedRooms = new Set(rooms.filter((room) => !room.available).map((room) => room.number));
  return (
    <section className="panel guest-board" aria-labelledby="guests-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><MessageSquareText size={19} /></span>
          <div><h2 id="guests-heading">{t('Guest correspondence', '予約メッセージ')}</h2>
            <p>{t('Open a guest’s conversation', '宿泊者を選ぶと会話を確認できます')}</p></div>
        </div>
        <span className="guest-count">{t(guests.length + ' arrivals', '到着予定 ' + guests.length + '名')}</span>
      </header>
      <div className="guest-grid">
        {ordered(guests).map((item) => {
          const details = evidence.get(item.guest);
          const guest = name(item.guest);
          const room = item.assigned_room;
          const outOfService = room !== null && closedRooms.has(room);
          const roomLabel = room === null ? t('No room assigned', '未配室')
            : outOfService ? t('Room ' + room + ' out of service', room + '号室は使用停止中')
              : t('Room ' + room, room + '号室');
          return (
            <button type="button" className={'guest-button' + (conflict.includes(item.guest) ? ' in-conflict' : '')}
              aria-label={t('View ' + guest + '’s messages', guest + '様のメッセージを表示')} key={item.guest} onClick={() => open(item.guest)}>
              <span className="guest-top">
                <span className="guest-avatar">{[...guest][0]}</span>
                <span className="guest-name">
                  <strong>{guest}</strong>
                  <span className={room === null || outOfService ? 'assignment-issue' : undefined}>{roomLabel}</span>
                </span>
                <ChevronRight size={17} className="guest-open" />
              </span>
              <span className="guest-chips">
                {details?.commitments.length
                  ? details.commitments.map((commitment) => <CommitmentChip item={commitment} key={commitment.feature} />)
                  : <span className="muted-text">{details ? t('No in-scope promises', '対象の確約なし') : t('Not analyzed', '未分析')}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface DrawerProps {
  guest: Reservation;
  guests: Reservation[];
  evidence: Evidence | undefined;
  questions: Question[];
  conflict: string[];
  open: (guest: string) => void;
  close: () => void;
  edit: (guest: string, index: number, text: string) => void;
  analyze: () => void;
  busy: boolean;
}

export function EvidenceDrawer({ guest, guests, evidence, questions, conflict, open, close, edit, analyze, busy }: DrawerProps) {
  const { language, t, name } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    setEditing(null);
    setChanged(false);
  }, [guest.guest]);

  const active = evidence?.commitments.filter((item) => item.state !== 'released') ?? [];
  const released = evidence?.commitments.filter((item) => item.state === 'released') ?? [];
  const shortcuts = guest.guest === 'Chika' && guest.messages[0]?.text === chikaRequest && guest.messages[1]?.from === 'hotel';

  function replace(index: number, text: string) {
    if (guest.messages[index].text !== text) {
      edit(guest.guest, index, text);
      setChanged(true);
    }
    setEditing(null);
  }

  function editOriginal(message: Message, index: number) {
    setDraft(message.text);
    setEditing(index);
  }

  function dismiss() {
    dialog.current?.close();
    close();
  }

  return (
    <dialog ref={dialog} className="evidence-drawer" aria-labelledby="evidence-heading" onCancel={(event) => {
      event.preventDefault();
      dismiss();
    }} onClick={(event) => {
      if (event.target === dialog.current) {
        const box = dialog.current.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right) dismiss();
      }
    }}>
      <div className="drawer-frame">
        <header className="drawer-header">
          <div className="panel-heading"><span className="panel-icon"><MessageSquareText size={20} /></span>
            <div><h2 id="evidence-heading">{t('Message evidence', 'メッセージの根拠')}</h2>
              <p>{t('Booking conversation', '予約時のやり取り')}</p></div>
          </div>
          <button type="button" className="icon-button" aria-label={t('Close evidence', 'メッセージを閉じる')} onClick={dismiss}><X size={21} /></button>
        </header>
        <nav className="drawer-tabs" aria-label={t('Guest threads', '宿泊者ごとの会話')}>
          {ordered(guests).map(({ guest: id }) => (
            <button className={'thread-tab' + (conflict.includes(id) ? ' flagged' : '')}
              type="button" key={id} aria-pressed={guest.guest === id} onClick={() => open(id)}>
              {conflict.includes(id) && <i className="dot red" />}{name(id)}
            </button>
          ))}
        </nav>

        <div className="drawer-content">
          <div className="thread-heading">
            <div><h3>{name(guest.guest)}</h3><p>{guest.assigned_room === null
              ? t('No room assigned', '未配室') : t('Assigned room ' + guest.assigned_room, '配室 ' + guest.assigned_room + '号室')}</p></div>
            <span className="thread-source">{evidence ? localized(sourceLabel[evidence.source], language) : t('Not analyzed', '未分析')}</span>
          </div>
          {active.length > 0 && (
            <div className="thread-commitments">{active.map((item) => <CommitmentChip item={item} key={item.feature} />)}</div>
          )}
          {released.length > 0 && (
            <div className="thread-commitments released-history">
              <h4>{t('Released history', '確約の取り消し履歴')}</h4>
              {released.map((item) => <CommitmentChip item={item} key={item.feature} />)}
            </div>
          )}
          {questions.map((item) => <p className="thread-question" key={item.feature}><CircleHelp size={17} />{questionText(item, language)}</p>)}
          <ol className="message-list" aria-label={t('Booking conversation', '予約時のやり取り')}>
            {guest.messages.map((message, index) => {
              const messageEvents = evidence?.events.filter((item) => item.message === index + 1) ?? [];
              const supports = evidence?.commitments.some((item) => item.messages.includes(index + 1)) ?? false;
              const isHotel = message.from === 'hotel';
              const speaker = isHotel ? t('Hotel', 'ホテル') : name(message.from);
              const inputId = 'edit-message-' + index;
              const originalLanguage = messageLanguage(message.text);
              const display = shownMessage(message.text, language);
              const tone = messageEvents.some((item) => item.kind === 'guarantee') ? ' promise-line' :
                messageEvents.some((item) => item.kind === 'unclear') ? ' question-line' : '';
              return (
                <li className={'message-row ' + (isHotel ? 'message-row-hotel' : 'message-row-guest')} key={index}>
                  <div className={'message' + (supports ? ' supporting' : '') + tone}>
                    <div className="message-header">
                      <span><strong>{speaker}</strong><span className="message-index">{t('Message ' + (index + 1), 'メッセージ ' + (index + 1))}</span></span>
                      <button type="button" className="text-button edit-button" onClick={() => editOriginal(message, index)}
                        aria-label={t('Edit ' + speaker + ' message ' + (index + 1), speaker + 'のメッセージ' + (index + 1) + 'を編集')}>
                        <Pencil size={14} /> {originalLanguage !== language ? t('Edit original', '原文を編集') : t('Edit', '編集')}
                      </button>
                    </div>
                    {editing === index ? (
                      <form className="message-edit" onSubmit={(event) => {
                        event.preventDefault();
                        if (draft.length && [...draft].length <= 2000) replace(index, draft);
                      }}>
                        <label htmlFor={inputId}>{t('Message text', 'メッセージ本文')}</label>
                        <textarea id={inputId} lang={originalLanguage} dir="auto" autoFocus value={draft} rows={4} required onChange={(event) => setDraft(event.target.value)} />
                        <div className="edit-actions">
                          <span>{[...draft].length} / 2000</span>
                          <button type="button" className="button button-quiet" onClick={() => setEditing(null)}>{t('Cancel', 'キャンセル')}</button>
                          <button type="submit" className="button button-primary" disabled={!draft.length || [...draft].length > 2000}>{t('Save message', '保存')}</button>
                        </div>
                      </form>
                    ) : (
                      display ? <blockquote lang={language} dir="auto">{display}</blockquote>
                        : <p className="message-untranslated">{t('Choose Japanese in the menu to read this message.',
                          'このメッセージを読むには、メニューで英語を選択してください。')}</p>
                    )}
                    {supports && messageEvents.length > 0 && (
                      <div className="message-labels">
                        {messageEvents.map((item) => <span key={item.feature}>
                          {localized(featureLabel[item.feature], language)} · {localized(eventLabel[item.kind], language)}
                        </span>)}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {shortcuts && (
            <section className="reply-shortcuts" aria-label={t('Chika’s reply shortcuts', 'チカ様への返信例')}>
              <h4>{t('Try a different hotel reply', 'ホテルの返信を変更する')}</h4>
              <div>
                <button type="button" className="button button-quiet" onClick={() => replace(1, conditionalReply)}>{t('Use conditional reply', '空室次第の返信にする')}</button>
                <button type="button" className="button button-quiet" onClick={() => replace(1, guaranteedReply)}>{t('Use guaranteed reply', '確約の返信にする')}</button>
              </div>
            </section>
          )}
          {changed && <p className="edit-notice" role="status">{t('Message saved. Check assignments to use the edited reply.', 'メッセージを保存しました。変更後の返信で配室を確認できます。')}</p>}
        </div>
        <footer className="drawer-footer">
          <button type="button" className="button button-quiet" onClick={dismiss}>{t('Back to desk', 'フロントに戻る')}</button>
          <button type="button" className="button button-primary" disabled={busy} onClick={analyze}>{t('Check assignments', '配室を確認')} <ArrowRight size={16} /></button>
        </footer>
      </div>
    </dialog>
  );
}
