import type { Event, Feature, Source, State } from './types';

export const featureLabel: Record<Feature, string> = {
  floor_9: 'Ninth floor',
  bathtub: 'Bathtub',
};

export const stateLabel: Record<State, string> = {
  guaranteed: 'Guaranteed',
  requested: 'Preference',
  released: 'Released',
  unclear: 'Needs review',
};

export const eventLabel: Record<Event['kind'], string> = {
  request: 'Request',
  conditional: 'Conditional',
  guarantee: 'Guarantee',
  release: 'Release',
  ack_release: 'Release acknowledged',
  unclear: 'Unclear',
};

export const sourceLabel: Record<Source, string> = {
  live: 'Nebius · live',
  cached_live: 'Nebius · cached',
  rehearsal: 'Rehearsal · sample messages',
};

export const caseTitle: Record<string, string> = {
  '01': 'Room outage',
  '02': 'Competing promises',
  '03': 'Room reopened',
  '04': 'Cannot guarantee',
  '05': 'Guest releases promise',
  '06': 'Ambiguous reply',
  '07': 'Extra bathtub',
  '08': 'Floor preference',
};

export const chikaRequest = 'できればバスタブ付きのお部屋をお願いします。';
export const conditionalReply = 'ご希望として承りました。当日の空室状況によります。';
export const guaranteedReply = 'バスタブ付きのお部屋を確約いたします。';

export const glosses = new Map([
  ['できれば9階のお部屋をお願いできますか。', 'Could I have a room on the ninth floor if possible?'],
  ['9階のお部屋を確約いたします。', 'We guarantee a room on the ninth floor.'],
  ['9階をご希望とのこと、承りました。空室状況によっては別の階になる場合がございます。',
    'We have noted your ninth-floor preference. Depending on availability, your room may be on another floor.'],
  [chikaRequest, 'A room with a bathtub if possible, please.'],
  [conditionalReply, 'We have noted your preference. It depends on availability that day.'],
  [guaranteedReply, 'We guarantee a room with a bathtub.'],
  ['バスタブ付きのお部屋は確約できませんが、ご希望は承っております。',
    'We cannot guarantee a bathtub, but we have noted your preference.'],
  ['バスタブ付きと、朝食の追加をお願いできますか。', 'Could we have a bathtub and add breakfast?'],
  ['どちらか一つだけ手配できました。', 'We could arrange only one of the two.'],
]);

export function count(value: number, singular: string, plural = singular + 's'): string {
  return value + ' ' + (value === 1 ? singular : plural);
}

export function ordered<T extends { guest: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.guest.localeCompare(right.guest, 'en'));
}
