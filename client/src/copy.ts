import type { Bilingual, Language } from './language';
import type { Event, Feature, Source, State } from './types';

export const featureLabel: Record<Feature, Bilingual> = {
  floor_3: ['Third floor', '3階'],
  floor_9: ['Ninth floor', '9階'],
  bathtub: ['Bathtub', 'バスタブ付き'],
};

export const japaneseRoomFeature: Record<Feature, string> = {
  floor_3: '3階の客室',
  floor_9: '9階の客室',
  bathtub: 'バスタブ付きの客室',
};

export const stateLabel: Record<State, Bilingual> = {
  guaranteed: ['Guaranteed', '確約'],
  requested: ['Preference', '希望'],
  released: ['Released', '取り消し済み'],
  unclear: ['Needs review', '要確認'],
};

export const eventLabel: Record<Event['kind'], Bilingual> = {
  request: ['Request', '希望'],
  conditional: ['Conditional', '空室状況による'],
  guarantee: ['Guarantee', '確約'],
  release: ['Release', '取り下げの申し出'],
  ack_release: ['Release acknowledged', '取り下げを了承'],
  unclear: ['Unclear', '要確認'],
};

export const sourceLabel: Record<Source, Bilingual> = {
  live: ['Nebius · live', 'Nebiusで分析済み'],
  sample: ['Test data', 'テストデータ'],
};

export const caseTitle: Record<string, Bilingual> = {
  '01': ['Room outage', '客室の利用停止'],
  '02': ['Competing promises', '確約に合う客室が不足'],
  '03': ['Room reopened', '客室の利用再開'],
  '04': ['Cannot guarantee', '希望として受け付け'],
  '05': ['Guest releases promise', '確約の取り消し'],
  '06': ['Ambiguous reply', '返信内容が不明'],
  '07': ['Extra bathtub', 'バスタブ付き客室を追加'],
  '08': ['Floor preference', '希望の階がある場合'],
};

export const chikaRequest = 'できればバスタブ付きのお部屋をお願いします。';
export const conditionalReply = 'ご希望として承りました。当日の空室状況によります。';
export const guaranteedReply = 'バスタブ付きのお部屋を確約いたします。';

const englishTranslations = new Map([
  ['できれば3階のお部屋をお願いできますか。', 'Could I have a room on the third floor if possible?'],
  ['3階のお部屋を確約いたします。', 'We guarantee a room on the third floor.'],
  ['3階をご希望とのこと、承りました。空室状況によっては別の階になる場合がございます。',
    'We have noted your third-floor preference. Depending on availability, your room may be on another floor.'],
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

const japaneseTranslations = new Map([
  ['Does the room have a bathtub?', 'お部屋にはバスタブがありますか？'],
  ['Yes. We guarantee a room with a bathtub for your stay.', 'はい。バスタブ付きのお部屋を確約いたします。'],
  ['I no longer need the tub. A shower-only room is fine.', 'バスタブは不要になりました。シャワーのみのお部屋で大丈夫です。'],
  ['Thank you. We have removed the bathtub requirement as agreed.', 'ご連絡ありがとうございます。バスタブ付きのお部屋の確約は、ご希望どおり取り消しました。'],
]);

export function messageLanguage(text: string): Language {
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ? 'ja' : 'en';
}

export function shownMessage(text: string, language: Language): string | undefined {
  if (messageLanguage(text) === language) return text;
  return (language === 'ja' ? japaneseTranslations : englishTranslations).get(text);
}

export function count(value: number, singular: string, plural = singular + 's'): string {
  return value + ' ' + (value === 1 ? singular : plural);
}

export function ordered<T extends { guest: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.guest.localeCompare(right.guest, 'en'));
}
