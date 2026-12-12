import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, CircleHelp, Clock3, FileText, FlaskConical, MessageSquareText, Pencil, ShieldCheck, X } from 'lucide-react';
import { chikaRequest, conditionalReply, eventLabel, featureLabel, glosses, guaranteedReply, ordered, sourceLabel, stateLabel } from './copy';
import type { Commitment, Evidence, Question, Reservation } from './types';

export function CommitmentChip({ item }: { item: Commitment }) {
  const Icon = { guaranteed: ShieldCheck, requested: Clock3, released: FileText, unclear: CircleHelp }[item.state];
  return <span className={'commitment-chip ' + item.state}><Icon size={13} />{featureLabel[item.feature]} · {stateLabel[item.state]}</span>;
}

interface GuestProps {
  guests: Reservation[];
  evidence: Map<string, Evidence>;
  conflict: string[];
  open: (name: string) => void;
}

export function Guests({ guests, evidence, conflict, open }: GuestProps) {
  return (
    <section className="panel guest-board" aria-labelledby="guests-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><MessageSquareText size={19} /></span>
          <div><h2 id="guests-heading">Guest correspondence</h2><p>Open a thread to see the original messages</p></div>
        </div>
        <span className="guest-count">{guests.length} arrivals</span>
      </header>
      <div className="guest-grid">
        {ordered(guests).map((item) => {
          const details = evidence.get(item.guest);
          return (
            <button type="button" className={'guest-button' + (conflict.includes(item.guest) ? ' in-conflict' : '')}
              aria-label={'View ' + item.guest + '’s messages'} key={item.guest} onClick={() => open(item.guest)}>
              <span className="guest-top">
                <span className="guest-avatar">{[...item.guest][0]}</span>
                <span className="guest-name"><strong>{item.guest}</strong><span>Room {item.assigned_room}</span></span>
                <ChevronRight size={17} className="guest-open" />
              </span>
              <span className="guest-chips">
                {details?.commitments.length
                  ? details.commitments.map((commitment) => <CommitmentChip item={commitment} key={commitment.feature} />)
                  : <span className="muted-text">{details ? 'No in-scope promises' : 'Not analyzed'}</span>}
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
  runUncached?: () => void;
  busy: boolean;
}

export function EvidenceDrawer({ guest, guests, evidence, questions, conflict, open, close, edit, analyze, runUncached, busy }: DrawerProps) {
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
            <div><h2 id="evidence-heading">Message evidence</h2><p>Original correspondence</p></div>
          </div>
          <button type="button" className="icon-button" aria-label="Close evidence" onClick={dismiss}><X size={21} /></button>
        </header>
        <nav className="drawer-tabs" aria-label="Guest threads">
          {ordered(guests).map(({ guest: name }) => (
            <button className={'thread-tab' + (conflict.includes(name) ? ' flagged' : '')}
              type="button" key={name} aria-pressed={guest.guest === name} onClick={() => open(name)}>
              {conflict.includes(name) && <i className="dot red" />}{name}
            </button>
          ))}
        </nav>

        <div className="drawer-content">
          <div className="thread-heading">
            <div><h3>{guest.guest}</h3><p>Tentative room {guest.assigned_room}</p></div>
            <span className="thread-source">{evidence ? sourceLabel[evidence.source] : 'Not analyzed'}</span>
          </div>
          {active.length > 0 && (
            <div className="thread-commitments">{active.map((item) => <CommitmentChip item={item} key={item.feature} />)}</div>
          )}
          {released.length > 0 && (
            <div className="thread-commitments released-history">
              <h4>Released history</h4>
              {released.map((item) => <CommitmentChip item={item} key={item.feature} />)}
            </div>
          )}
          {questions.map((item) => <p className="thread-question" key={item.feature}><CircleHelp size={17} />{item.text}</p>)}
          <ol className="message-list">
            {guest.messages.map((message, index) => {
              const messageEvents = evidence?.events.filter((item) => item.message === index + 1) ?? [];
              const supports = evidence?.commitments.some((item) => item.messages.includes(index + 1)) ?? false;
              const gloss = glosses.get(message.text);
              const tone = messageEvents.some((item) => item.kind === 'guarantee') ? ' promise-line' :
                messageEvents.some((item) => item.kind === 'unclear') ? ' question-line' : '';
              const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(message.text);
              const speaker = message.from === 'hotel' ? 'Hotel' : message.from;
              const inputId = 'edit-message-' + index;
              return (
                <li className={'message' + (supports ? ' supporting' : '') + tone} key={index}>
                  <div className="message-header">
                    <span><strong>{speaker}</strong><span className="message-index">Message {index + 1}</span></span>
                    <button type="button" className="text-button edit-button" onClick={() => { setDraft(message.text); setEditing(index); }}
                      aria-label={'Edit ' + speaker + ' message ' + (index + 1)}>
                      <Pencil size={14} /> Edit
                    </button>
                  </div>
                  {editing === index ? (
                    <form className="message-edit" onSubmit={(event) => {
                      event.preventDefault();
                      if (draft.length && [...draft].length <= 2000) replace(index, draft);
                    }}>
                      <label htmlFor={inputId}>Message text</label>
                      <textarea id={inputId} dir="auto" autoFocus value={draft} rows={4} required onChange={(event) => setDraft(event.target.value)} />
                      <div className="edit-actions">
                        <span>{[...draft].length} / 2000</span>
                        <button type="button" className="button button-quiet" onClick={() => setEditing(null)}>Cancel</button>
                        <button type="submit" className="button button-primary" disabled={!draft.length || [...draft].length > 2000}>Save message</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <blockquote lang={japanese ? 'ja' : undefined} dir="auto">{message.text}</blockquote>
                      {gloss && <p className="gloss"><span>English gloss</span>{gloss}</p>}
                    </>
                  )}
                  {supports && messageEvents.length > 0 && (
                    <div className="message-labels">
                      {messageEvents.map((item) => <span key={item.feature}>{featureLabel[item.feature]} · {eventLabel[item.kind]}</span>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {shortcuts && (
            <section className="reply-shortcuts" aria-label="Chika’s reply shortcuts">
              <h4>Try a different hotel reply</h4>
              <div>
                <button type="button" className="button button-quiet" onClick={() => replace(1, conditionalReply)}>Use conditional reply</button>
                <button type="button" className="button button-quiet" onClick={() => replace(1, guaranteedReply)}>Use guaranteed reply</button>
              </div>
            </section>
          )}
          {changed && <p className="edit-notice" role="status">Message saved. Run the analysis to use the edited reply.</p>}
        </div>
        <footer className="drawer-footer">
          <button type="button" className="button button-quiet" onClick={dismiss}>Back to desk</button>
          <div className="analysis-actions">
            {runUncached && (
              <button type="button" className="button button-quiet uncached-button" disabled={busy} onClick={runUncached}>
                <FlaskConical size={15} /> Run uncached
              </button>
            )}
            <button type="button" className="button button-primary" disabled={busy} onClick={analyze}>Find a plan <ArrowRight size={16} /></button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
