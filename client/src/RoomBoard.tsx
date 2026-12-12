import { Bath, ChevronDown, CircleAlert, DoorClosed, DoorOpen, LayoutGrid, Lock, ShowerHead } from 'lucide-react';
import { ordered } from './copy';
import { useLanguage } from './language';
import type { Language } from './language';
import type { Analysis, Room, Scenario } from './types';

interface Props {
  scenario: Scenario;
  decision: Analysis | null;
  compare: boolean;
  inspectedRoom: string | null;
  toggleRoom: (room: string) => void;
  assignGuest: (room: string, guest: string | null) => void;
  inspectRoom: (room: string) => void;
}

export function bathroomLabel(bathroom: Room['bathroom'], language: Language) {
  if (language === 'ja') return bathroom === 'bathtub' ? 'バスタブ付き' : 'シャワーのみ';
  return bathroom === 'bathtub' ? 'Bathtub' : 'Shower only';
}

export function isAssignable(room: Room) {
  return room.available && !room.occupied;
}

export function RoomBoard({ scenario, decision, compare, inspectedRoom, toggleRoom, assignGuest, inspectRoom }: Props) {
  const { t, name, language } = useLanguage();
  const floors = [...new Set(scenario.rooms.map((room) => room.floor))].sort((a, b) => b - a);
  const available = scenario.rooms.filter(isAssignable).length;
  const occupied = scenario.rooms.filter((room) => room.occupied).length;
  const unavailable = scenario.rooms.length - available - occupied;
  const guests = ordered(scenario.reservations);
  const occupants = new Map<string, string>();
  for (const { guest, assigned_room } of guests) {
    if (assigned_room !== null) occupants.set(assigned_room, guest);
  }
  const proposed = compare && decision?.plan ? new Map(Object.entries(decision.plan).map(([guest, room]) => [room, guest])) : null;
  const conflict = decision?.conflict;

  return (
    <section className="panel room-board" aria-labelledby="rooms-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><LayoutGrid size={19} /></span>
          <div>
            <h2 id="rooms-heading">{t('Room board', '客室一覧')}</h2>
            <p>{proposed ? t('Current and proposed assignments', '現在の配室と提案の比較') : t('Current assignments', '現在の配室')}</p>
          </div>
        </div>
        <div className="board-counts">
          <span><i className="dot green" />{t(available + ' available', '利用可能 ' + available + '室')}</span>
          {occupied > 0 && <span><i className="dot occupied-dot" />{t(occupied + ' occupied', '利用中 ' + occupied + '室')}</span>}
          {unavailable > 0 && <span><i className="dot red" />{t(unavailable + ' out of service', '使用停止 ' + unavailable + '室')}</span>}
        </div>
      </header>

      <div className="floors">
        {floors.map((floor) => (
          <div className="floor-row" key={floor}>
            <div className="floor-label">{language === 'en' && 'Floor'} <strong>{floor}</strong>{language === 'ja' && '階'}</div>
            <div className="floor-rooms">
              {scenario.rooms.filter((room) => room.floor === floor)
                .sort((left, right) => left.number.localeCompare(right.number, 'en')).map((room) => {
                const guest = occupants.get(room.number);
                const nextGuest = proposed?.get(room.number);
                const BathIcon = room.bathroom === 'bathtub' ? Bath : ShowerHead;
                const qualifies = conflict?.rooms.includes(room.number);
                const canInspect = decision?.exclusions.some((item) => item.room === room.number);
                return (
                  <article className={'room-card' + (room.occupied ? ' occupied' : room.available ? '' : ' unavailable') +
                    (qualifies ? ' qualifies' : '') + (inspectedRoom === room.number ? ' inspected' : '')}
                    key={room.number} aria-label={t('Room ' + room.number, room.number + '号室')}>
                    <div className="room-top">
                      {canInspect ? (
                        <button className="room-number room-number-button" type="button"
                          aria-label={t('Inspect room ' + room.number, room.number + '号室の条件を見る')}
                          onClick={() => inspectRoom(room.number)}>
                          {room.number}
                        </button>
                      ) : <span className="room-number">{room.number}</span>}
                      {room.occupied ? (
                        <span className="occupied-lock" title={t('Guest checked in', 'チェックイン済み')}><Lock size={15} /></span>
                      ) : (
                        <button type="button" className="room-switch" role="switch" aria-checked={room.available}
                          aria-label={t('Room ' + room.number + ' in service', room.number + '号室を利用可能にする')}
                          onClick={() => toggleRoom(room.number)}>
                          <span className="switch-thumb" />
                        </button>
                      )}
                    </div>
                    <div className="room-meta">
                      <span className="bath"><BathIcon size={15} />{bathroomLabel(room.bathroom, language)}</span>
                      {room.occupied ? <span className="occupied-label">{t('Occupied', '利用中')}</span> :
                        room.available ? <span className="in-label">{t('In service', '利用可能')}</span>
                        : <span className="out-label"><CircleAlert size={13} />{t('Out of service', '使用停止')}</span>}
                    </div>
                    <div className="room-occupancy">
                      {guest || room.occupied ? <DoorClosed size={14} /> : <DoorOpen size={14} />}
                      {room.occupied ? <span>{t('Guest checked in', 'チェックイン済み')}</span> : (
                        <label className="select-control room-guest-control">
                          <span className="sr-only">{t('Assigned guest for room ' + room.number, room.number + '号室の宿泊者')}</span>
                          <select value={guest ?? ''} disabled={!room.available && !guest}
                            onChange={(event) => assignGuest(room.number, event.target.value || null)}>
                            <option value="">{t('Empty', '空室')}</option>
                            {guests.filter(({ guest: candidate }) => room.available || candidate === guest)
                              .map(({ guest: candidate }) => <option key={candidate} value={candidate}>{name(candidate)}</option>)}
                          </select>
                          <ChevronDown size={12} aria-hidden="true" />
                        </label>
                      )}
                      {qualifies && <span className="room-qualifies">{t('In conflict', '希望が競合')}</span>}
                    </div>
                    {proposed && !room.occupied && <div className="room-proposal">{t('Proposed', '提案')} <b>{nextGuest ? name(nextGuest) : t('Empty', '空室')}</b></div>}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
