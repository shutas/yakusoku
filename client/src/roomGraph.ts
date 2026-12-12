import type { Commitment, Feature, GraphEdge, GraphNode, GraphSnapshot, Scenario } from './types';

export function deskGraph(scenario: Scenario, commitments: Commitment[]): GraphSnapshot {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const features = new Set<Feature>();

  for (const room of [...scenario.rooms].sort((left, right) => left.number.localeCompare(right.number, 'en'))) {
    const id = 'room:' + room.number;
    nodes.push({ id, kind: 'room', room: room.number, floor: room.floor, bathroom: room.bathroom,
      available: room.available, occupied: room.occupied });
    const offers: Feature[] = [];
    if (room.floor === 3) offers.push('floor_3');
    if (room.floor === 9) offers.push('floor_9');
    if (room.bathroom === 'bathtub') offers.push('bathtub');
    for (const feature of offers) {
      features.add(feature);
      edges.push({ from: id, to: 'feature:' + feature, kind: 'OFFERS' });
    }
  }

  for (const reservation of scenario.reservations) {
    const guest = reservation.guest;
    const id = 'guest:' + guest;
    nodes.push({ id, kind: 'guest', guest });
    if (reservation.assigned_room !== null) {
      edges.push({ from: id, to: 'room:' + reservation.assigned_room, kind: 'TENTATIVELY_IN' });
    }
    for (let index = 1; index <= reservation.messages.length; index++) {
      const message = 'message:' + guest + ':' + index;
      nodes.push({ id: message, kind: 'message', guest, index });
      edges.push({ from: id, to: message, kind: 'HAS_MESSAGE' });
    }
  }

  for (const { guest, feature, state, messages } of commitments) {
    const id = 'commitment:' + guest + ':' + feature;
    nodes.push({ id, kind: 'commitment', guest, feature, state });
    edges.push({ from: 'guest:' + guest, to: id, kind: 'HAS' });
    edges.push({ from: id, to: 'feature:' + feature, kind: 'REQUIRES_FEATURE' });
    features.add(feature);
    for (const index of messages) {
      edges.push({ from: id, to: 'message:' + guest + ':' + index, kind: 'SUPPORTED_BY' });
    }
  }
  for (const feature of [...features].sort()) nodes.push({ id: 'feature:' + feature, kind: 'feature', feature });
  return { nodes, edges };
}
