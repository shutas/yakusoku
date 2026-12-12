import type { Feature, Room } from './types';

export function isAssignable(room: Room) {
  return room.available && !room.occupied;
}

export function roomFeatures(room: Room): Feature[] {
  const offers: Feature[] = [];
  if (room.floor === 3) offers.push('floor_3');
  if (room.floor === 9) offers.push('floor_9');
  if (room.bathroom === 'bathtub') offers.push('bathtub');
  return offers;
}
