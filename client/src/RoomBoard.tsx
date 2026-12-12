import { Bath, CircleAlert, DoorClosed, DoorOpen, LayoutGrid, ShowerHead } from 'lucide-react';
import type { Analysis, Room, Scenario } from './types';

interface Props {
  scenario: Scenario;
  decision: Analysis | null;
  compare: boolean;
  inspectedRoom: string | null;
  toggleRoom: (room: string) => void;
  inspectRoom: (room: string) => void;
}

export function bathroomLabel(room: Room) {
  return room.bathroom === 'bathtub' ? 'Bathtub' : 'Shower only';
}

export function RoomBoard({ scenario, decision, compare, inspectedRoom, toggleRoom, inspectRoom }: Props) {
  const floors = [...new Set(scenario.rooms.map((room) => room.floor))].sort((a, b) => b - a);
  const available = scenario.rooms.filter((room) => room.available).length;
  const occupants = new Map(scenario.reservations.map(({ assigned_room, guest }) => [assigned_room, guest]));
  const proposed = compare && decision?.plan ? new Map(Object.entries(decision.plan).map(([guest, room]) => [room, guest])) : null;
  const conflict = decision?.conflict;

  return (
    <section className="panel room-board" aria-labelledby="rooms-heading">
      <header className="panel-header">
        <div className="panel-heading">
          <span className="panel-icon"><LayoutGrid size={19} /></span>
          <div>
            <h2 id="rooms-heading">Room board</h2>
            <p>{proposed ? 'Tentative and proposed assignments' : 'Tentative assignments'}</p>
          </div>
        </div>
        <div className="board-counts">
          <span><i className="dot green" />{available} available</span>
          {available < scenario.rooms.length && <span><i className="dot red" />{scenario.rooms.length - available} out of service</span>}
        </div>
      </header>

      <div className="floors">
        {floors.map((floor) => (
          <div className="floor-row" key={floor}>
            <div className="floor-label">Floor <strong>{floor}</strong></div>
            <div className="floor-rooms">
              {scenario.rooms.filter((room) => room.floor === floor).map((room) => {
                const guest = occupants.get(room.number);
                const BathIcon = room.bathroom === 'bathtub' ? Bath : ShowerHead;
                const qualifies = conflict?.rooms.includes(room.number);
                const canInspect = decision?.exclusions.some((item) => item.room === room.number);
                return (
                  <article className={'room-card' + (room.available ? '' : ' unavailable') +
                    (qualifies ? ' qualifies' : '') + (inspectedRoom === room.number ? ' inspected' : '')}
                    key={room.number} aria-label={'Room ' + room.number}>
                    <div className="room-top">
                      {canInspect ? (
                        <button className="room-number room-number-button" type="button"
                          aria-label={'Inspect room ' + room.number} onClick={() => inspectRoom(room.number)}>
                          {room.number}
                        </button>
                      ) : <span className="room-number">{room.number}</span>}
                      <button type="button" className="room-switch" role="switch" aria-checked={room.available}
                        aria-label={'Room ' + room.number + ' in service'} onClick={() => toggleRoom(room.number)}>
                        <span className="switch-thumb" />
                      </button>
                    </div>
                    <div className="room-meta">
                      <span className="bath"><BathIcon size={15} />{bathroomLabel(room)}</span>
                      {room.available ? <span className="in-label">In service</span> : <span className="out-label"><CircleAlert size={13} />Out of service</span>}
                    </div>
                    <div className="room-occupancy">
                      {guest ? <DoorClosed size={14} /> : <DoorOpen size={14} />}
                      <span>{guest ? <><b>{guest}</b><span className="occupancy-note"> · Tentative</span></> : 'Empty'}</span>
                      {qualifies && <span className="room-qualifies">In conflict</span>}
                    </div>
                    {proposed && <div className="room-proposal">Proposed <b>{proposed.get(room.number) ?? 'Empty'}</b></div>}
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
