import { createContext, useContext } from 'react';
import { japaneseRoomFeature } from './copy';
import type { Problem, Question } from './types';

export type Language = 'en' | 'ja';
export type Bilingual = readonly [english: string, japanese: string];

export const LanguageContext = createContext<Language>('en');

const japaneseNames = new Map([['Aya', 'あや'], ['Chika', 'ちか']]);

export function useLanguage() {
  const language = useContext(LanguageContext);
  const t = (english: string, japanese: string) => language === 'ja' ? japanese : english;
  return {
    language, t,
    name: (guest: string) => language === 'ja' ? japaneseNames.get(guest) ?? guest : guest,
    list: (items: string[]) => new Intl.ListFormat(language, { type: 'conjunction' }).format(items),
  };
}

export function localized(pair: Bilingual, language: Language) {
  return pair[language === 'ja' ? 1 : 0];
}

export function questionText(question: Question, language: Language) {
  if (language === 'en') return question.text;
  const guest = japaneseNames.get(question.guest) ?? question.guest;
  const feature = japaneseRoomFeature[question.feature];
  switch (question.reason) {
    case 'bathtub_or_breakfast': return 'ホテルが確約したのは、バスタブ付き客室と朝食のどちらですか？';
    case 'pending_release': return `ホテルは、${guest}様からの「${feature}は不要」との連絡を了承しましたか？`;
    case 'unilateral_release': return `${feature}の確約を取り消すことに、${guest}様は同意しましたか？`;
    case 'contradiction': return `ホテルは現在も、${feature}を確約していますか？`;
    default: return `ホテルは${feature}を確約しましたか、それとも希望として受け付けましたか？`;
  }
}

const japaneseErrors: Record<string, string> = {
  desk_unreachable: '確認サービスに接続できません。接続を確認してから、もう一度お試しください。',
  desk_busy: '確認サービスが混み合っています。少し待ってから、もう一度お試しください。',
  origin_denied: 'フロント画面は、管理者から案内されたアドレスで開いてください。',
  json_required: '確認リクエストを送信できませんでした。画面を開き直してお試しください。',
  body_too_large: '確認するメッセージの量が上限を超えています。内容を見直してからお試しください。',
  unknown_sample: '変更後のメッセージに対応するテストデータがありません。',
  inference_timeout: '時間内にメッセージを読み取れませんでした。もう一度お試しください。',
  invalid_events: 'メッセージから確約と希望を確認できませんでした。もう一度お試しください。',
  invalid_input: '入力内容を確認し、必要な箇所を修正してからお試しください。',
  nebius_not_configured: '分析にはNebiusの設定が必要です。管理者にAPIキーとモデルの設定を依頼してください。',
  nebius_unavailable: 'Nebiusに接続できません。少し待ってから、もう一度お試しください。',
  nebius_rejected: 'Nebiusで分析できませんでした。管理者にAPIキー、利用枠、モデルの確認を依頼してください。',
  graph_parity_failed: 'Neo4jの照合結果と、部屋割りの確認結果が一致しませんでした。もう一度お試しください。',
};

export function problemText(problem: Problem, language: Language) {
  return language === 'en' ? problem.description :
    japaneseErrors[problem.code] ?? '部屋割りの確認中に問題が起きました。入力内容と接続を確認して、もう一度お試しください。';
}
