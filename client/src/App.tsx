import { useEffect, useState } from 'react';
import { Building2, ChevronDown, Languages, LoaderCircle, Network, RotateCcw } from 'lucide-react';
import { caseTitle } from './copy';
import { Decision } from './Decision';
import { EvidenceDrawer, Guests } from './Evidence';
import { GraphDialog } from './GraphDialog';
import { LanguageContext, localized, useLanguage } from './language';
import type { Language } from './language';
import { RoomBoard } from './RoomBoard';
import { useDesk } from './useDesk';

function ServiceIndicators({ desk }: { desk: ReturnType<typeof useDesk> }) {
  const { t } = useLanguage();
  const { analysis, health, problem, evidence, stage } = desk;
  const sources = [...evidence.values()].map((item) => item.source);
  const extractionFailed = problem && (problem.code.startsWith('nebius_') ||
    ['inference_timeout', 'invalid_events', 'desk_unreachable'].includes(problem.code));
  const extractionReady = health?.nebius.configured && health.nebius.status !== 'unavailable';
  const extractionLabel = stage === 'reading' ? t('Reading messages…', '読み取り中…')
    : extractionFailed ? t('Nebius check failed', 'Nebiusで分析できませんでした')
      : sources.includes('sample') ? t('Test data', 'テストデータ')
        : sources.includes('live') || health?.nebius.status === 'connected' ? t('Nebius live', 'Nebiusでライブ分析')
          : extractionReady ? t('Nebius ready', 'Nebiusに接続できます')
            : health?.nebius.status === 'unavailable' ? t('Nebius unavailable', 'Nebiusに接続できません')
              : t('Nebius setup required', 'Nebiusの設定が必要');
  const matched = analysis?.sources.matching;
  const graphReady = health?.neo4j.status === 'connected';
  const matchLabel = stage === 'matching' ? t('Matching rooms…', '照合中…')
    : matched === 'neo4j' ? t('Neo4j matching', 'Neo4jで照合済み')
      : matched === 'skipped' ? t('Awaiting clarification', '回答待ち')
        : problem?.code === 'graph_parity_failed' ? t('Matching paused', '照合を保留中')
          : !matched && graphReady ? t('Neo4j ready', 'Neo4jに接続済み') : t('Local matching', 'ローカル照合');
  const matchLive = matched === 'neo4j' || (!matched && graphReady && !problem);
  return (
    <div className="service-indicators" aria-label={t('Analysis services', '分析サービス')}>
      <div className="service" aria-label={t('Message extraction status', 'メッセージ分析の状態')}>
        <span className="service-label">{t('Message extraction', 'メッセージ分析')}</span>
        <span className="service-value"><i className={'dot ' + (extractionReady && !extractionFailed ? 'green' : 'amber')} />{extractionLabel}</span>
      </div>
      <div className="service" aria-label={t('Room matching status', '配室照合の状態')}
        title={analysis?.matching_notice ? t('Neo4j unavailable', 'Neo4jに接続できません') : undefined}>
        <span className="service-label">{t('Room matching', '配室照合')}</span>
        <span className="service-value"><i className={'dot ' + (matchLive ? 'green' : 'amber')} />{matchLabel}</span>
      </div>
    </div>
  );
}

export function App() {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('yakusoku-language') === 'ja' ? 'ja' : 'en'; }
    catch { return 'en'; }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === 'ja' ? '約束 · ホテルフロント' : 'Yakusoku · Front desk';
    try { localStorage.setItem('yakusoku-language', language); }
    catch { /* The current tab still uses the selected language. */ }
  }, [language]);

  return <LanguageContext.Provider value={language}><Desk onLanguageChange={setLanguage} /></LanguageContext.Provider>;
}

function Desk({ onLanguageChange }: { onLanguageChange: (language: Language) => void }) {
  const { language, t } = useLanguage();
  const desk = useDesk();
  const { scenario, analysis, cases, stage, evidence } = desk;
  const [openGuest, setOpenGuest] = useState<string | null>(null);
  const [showGraph, setShowGraph] = useState(false);
  const [compare, setCompare] = useState(false);
  const [inspected, setInspected] = useState<string | null>(null);

  function clearView() {
    setCompare(false);
    setInspected(null);
  }

  function pick(id: string) {
    setOpenGuest(null);
    setShowGraph(false);
    clearView();
    desk.loadCase(id);
  }

  function find() {
    setOpenGuest(null);
    setShowGraph(false);
    clearView();
    desk.analyze();
  }

  function toggleRoom(room: string) {
    clearView();
    desk.toggleRoom(room);
  }

  const conflict = analysis?.conflict?.guests ?? [];
  const guest = scenario?.reservations.find((item) => item.guest === openGuest);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand" aria-label={t('Yakusoku', '約束')}>
            <img className="brand-mark" src="/assets/yakusoku-mark.svg" width={36} height={36} alt="" />
            <strong>{t('yakusoku', '約束')}</strong>
          </div>
          {scenario && <ServiceIndicators desk={desk} />}
          <div className="topbar-controls">
            {scenario && (
              <>
                <label className="select-control case-control">
                  <span className="sr-only">{t('Scenario', 'シナリオ')}</span>
                  <select value={scenario.case_id} onChange={(event) => pick(event.target.value)}>
                    {cases.map((item) => <option value={item.case_id} key={item.case_id}>
                      {item.case_id} · {caseTitle[item.case_id] ? localized(caseTitle[item.case_id], language) : item.case_id}
                    </option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </label>
                <button type="button" className="button button-quiet reset-button" onClick={() => pick('01')}>
                  <RotateCcw size={16} /> {t('Reset demo', 'デモをリセット')}
                </button>
                <button type="button" className="button button-quiet graph-button" onClick={() => setShowGraph(true)}>
                  <Network size={16} /> {t('View graph', 'グラフを表示')}
                </button>
              </>
            )}
            <label className="select-control language-control">
              <Languages size={16} className="language-icon" aria-hidden="true" />
              <span className="sr-only">{t('Language', '表示言語')}</span>
              <select value={language} onChange={(event) => onLanguageChange(event.target.value as Language)}>
                <option value="en">{t('English', '英語')}</option>
                <option value="ja">{t('Japanese', '日本語')}</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        </div>
      </header>

      <main className="workspace">
        <div className="workspace-intro">
          <div>
            <div className="property"><Building2 size={15} /> {t('Aoyama House · Tokyo', '青山ハウス · 東京')}</div>
            <h1>{t('Tonight’s room assignments', '今夜の配室')}</h1>
          </div>
        </div>

        {scenario ? (
          <div className="desk-grid">
            <RoomBoard scenario={scenario} decision={analysis} compare={compare} inspectedRoom={inspected}
              toggleRoom={toggleRoom} inspectRoom={setInspected}
              assignGuest={(room, guest) => { clearView(); desk.assignGuest(room, guest); }} />
            <Decision scenario={scenario} result={analysis} appliedChanges={desk.appliedChanges} problem={desk.problem} stage={stage}
              compare={compare} toggleCompare={() => setCompare((value) => !value)}
              inspectedRoom={inspected} inspectRoom={setInspected}
              find={find} apply={() => { clearView(); desk.applyPlan(); }}
              open={setOpenGuest} reopen={toggleRoom} />
            <Guests guests={scenario.reservations} evidence={evidence} conflict={conflict} open={setOpenGuest} />
          </div>
        ) : (
          <section className="panel loading-desk" role="status">
            {desk.loadError ? (
              <><span>{t('Couldn’t load the front desk.', 'フロント画面を読み込めませんでした。')}</span>
                <button type="button" className="button button-quiet" onClick={desk.reload}>{t('Retry', '再試行')}</button></>
            ) : <><LoaderCircle size={20} className="spin" /> {t('Opening the front desk…', 'フロント画面を読み込み中…')}</>}
          </section>
        )}
      </main>
      {showGraph && scenario && <GraphDialog key={scenario.case_id} scenario={scenario} analysis={analysis}
        busy={Boolean(stage)} problem={desk.problem} close={() => setShowGraph(false)}
        analyze={() => { clearView(); desk.analyze(); }} openEvidence={(name) => { setShowGraph(false); setOpenGuest(name); }} />}
      {guest && scenario && (
        <EvidenceDrawer guest={guest} guests={scenario.reservations} evidence={evidence.get(guest.guest)}
          questions={analysis?.questions.filter((item) => item.guest === guest.guest) ?? []}
          conflict={conflict} open={setOpenGuest} close={() => setOpenGuest(null)} busy={Boolean(stage)}
          edit={(name, index, text) => { clearView(); desk.editMessage(name, index, text); }}
          analyze={find} />
      )}
    </>
  );
}
