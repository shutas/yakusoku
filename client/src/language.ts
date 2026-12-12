import { createContext, useContext } from 'react';
import type { Problem, Question } from './types';

export type Language = 'en' | 'ja';
export type Bilingual = readonly [english: string, japanese: string];

export const LanguageContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
}>({ language: 'en', setLanguage: () => {} });

const japaneseNames = new Map([['Aya', 'アヤ'], ['Ben', 'ベン'], ['Chika', 'チカ']]);

export function useLanguage() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = (english: string, japanese: string) => language === 'ja' ? japanese : english;
  return {
    language, setLanguage, t,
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
  const feature = {
    bathtub: 'バスタブ付きの客室', floor_3: '3階の客室', floor_9: '9階の客室',
  }[question.feature];
  switch (question.reason) {
    case 'bathtub_or_breakfast': return 'ホテルが確約したのは、バスタブ付きの客室と朝食のどちらですか？';
    case 'pending_release': return `${guest}様が「${feature}は不要」と伝えたことを、ホテルは確認しましたか？`;
    case 'unilateral_release': return `${guest}様は「${feature}」の確約を取り消すことに同意しましたか？`;
    case 'contradiction': return `ホテルは引き続き「${feature}」を確約していますか？`;
    default: return `「${feature}」は確約ですか、それとも希望として受け付けただけですか？`;
  }
}

const japaneseErrors: Record<string, string> = {
  desk_unreachable: '配室サービスに接続できません。サービスの起動を確認してから、もう一度お試しください。',
  desk_busy: '配室サービスが混み合っています。少し待ってから、もう一度お試しください。',
  analysis_expired: '以前の分析結果の有効期限が切れました。「配室を確認」で最新の結果を取得してください。',
  unknown_sample: '編集後のメッセージにはデモ用の分析結果がありません。ライブ分析を選ぶか、元のメッセージに戻してください。',
  inference_timeout: 'メッセージの読み取りに時間がかかっています。もう一度お試しください。',
  invalid_events: 'メッセージと分析結果を照合できませんでした。もう一度お試しください。',
  invalid_input: '入力内容を確認してから、もう一度お試しください。',
  nebius_not_configured: 'ライブ分析を使うには、サーバーにAPIキーとモデルを設定して再起動してください。',
  nebius_unavailable: 'Nebiusに接続できません。少し待ってから、もう一度お試しください。',
  nebius_rejected: 'Nebiusで分析を実行できませんでした。APIキー、利用枠、モデルの設定を確認してください。',
  graph_parity_failed: 'Neo4jと配室ルールで照合結果が一致しませんでした。もう一度お試しください。',
};

export function problemText(problem: Problem, language: Language) {
  return language === 'en' ? problem.description :
    japaneseErrors[problem.code] ?? '配室案を確認できませんでした。入力と接続を確認して、もう一度お試しください。';
}
