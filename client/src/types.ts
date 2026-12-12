export type Feature = 'floor_3' | 'floor_9' | 'bathtub';
export type State = 'guaranteed' | 'requested' | 'released' | 'unclear';
export type Source = 'live' | 'sample';
export type Matching = 'neo4j' | 'local' | 'skipped';

export interface Room {
  number: string;
  floor: number;
  bathroom: 'bathtub' | 'shower_only';
  available: boolean;
  occupied?: boolean;
}

export interface Message {
  from: string;
  text: string;
}

export interface Reservation {
  guest: string;
  assigned_room: string | null;
  messages: Message[];
}

export interface Scenario {
  case_id: string;
  stay: string;
  rooms: Room[];
  reservations: Reservation[];
}

export interface Event {
  message: number;
  feature: Feature;
  kind: 'request' | 'conditional' | 'guarantee' | 'release' | 'ack_release' | 'unclear';
}

export interface FeatureLink {
  guest: string;
  feature: Feature;
}

export interface Commitment extends FeatureLink {
  state: State;
  messages: number[];
}

export interface Question extends FeatureLink {
  messages: number[];
  text: string;
  reason: 'bathtub_or_breakfast' | 'pending_release' | 'unilateral_release' | 'contradiction' | 'ambiguity';
}

export type GraphNode = { id: string } & (
  | { kind: 'guest'; guest: string }
  | { kind: 'message'; guest: string; index: number }
  | { kind: 'commitment'; guest: string; feature: Feature; state: State }
  | { kind: 'feature'; feature: Feature }
  | { kind: 'room'; room: string; floor: number; bathroom: Room['bathroom']; available: boolean; occupied?: boolean }
);

export interface GraphEdge {
  from: string;
  to: string;
  kind: 'OFFERS' | 'HAS' | 'HAS_MESSAGE' | 'TENTATIVELY_IN' | 'REQUIRES_FEATURE' | 'SUPPORTED_BY';
}

export interface GraphSnapshot {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Conflict {
  guests: string[];
  rooms: string[];
  shortfall: number;
}

export interface Exclusion {
  room: string;
  available: boolean;
  misses: FeatureLink[];
}

export interface Suggestion {
  room: string;
  valid: number;
  changes: number;
}

export interface AffectedGuest {
  guest: string;
  room: string | null;
  missed_guarantees: Feature[];
}

export interface AppliedPlan {
  changes: number;
  fallback: boolean;
  affectedGuests: AffectedGuest[];
}

export interface Analysis {
  revision: number;
  status: 'feasible' | 'blocked' | 'review';
  sources: { extraction: Record<string, Source>; matching: Matching };
  events: Record<string, Event[]>;
  commitments: Commitment[];
  questions: Question[];
  eligible: Record<string, string[]> | null;
  checked: number | null;
  valid: number | null;
  plan: Record<string, string> | null;
  changes: number | null;
  guarantees_kept: number | null;
  unmet: FeatureLink[] | null;
  conflict: Conflict | null;
  suggestion: Suggestion | null;
  exclusions: Exclusion[];
  fallback_plan?: Record<string, string | null> | null;
  affected_guests?: AffectedGuest[];
  matching_notice: string | null;
  graph: GraphSnapshot | null;
}

interface ServiceHealth {
  configured: boolean;
  status: 'not_configured' | 'unchecked' | 'connected' | 'unavailable';
  tested_successfully: boolean;
}

export interface Health {
  nebius: ServiceHealth & { model: string | null; prompt_version: string };
  neo4j: ServiceHealth;
}

export interface Problem {
  code: string;
  description: string;
  retry: boolean;
  fields?: { path: string; message: string }[];
}

export interface Evidence {
  source: Source;
  events: Event[];
  commitments: Commitment[];
}

export type Stage = 'reading' | 'matching';
