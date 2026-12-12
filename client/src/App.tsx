import { useEffect, useState } from 'react';
import { Building2, ChevronDown, Eye, KeyRound, Languages, LoaderCircle, Network, RotateCcw, Sparkles } from 'lucide-react';
import { caseTitle } from './copy';
import { Decision } from './Decision';
import { EvidenceDrawer, Guests } from './Evidence';
import { GraphDialog } from './GraphDialog';
import { LanguageContext, localized, useLanguage } from './language';
import type { Language } from './language';
import { RoomBoard } from './RoomBoard';
import type { Mode } from './types';
import { useDesk } from './useDesk';

function useServices(desk: ReturnType<typeof useDesk>) {
  const { t } = useLanguage();
  const { analysis, health, mode, problem } = desk;
  const matched = analysis?.sources.matching;
  const matchLabel = matched === 'neo4j' ? t('Neo4j matching', 'Neo4jで照合済み')
    : matched === 'local' ? t('Local matching', 'ローカルで照合済み')
      : matched === 'skipped' ? t('Awaiting clarification', '回答待ち')
        : problem?.code === 'graph_parity_failed' ? t('Matching paused', '照合を保留中')
          : health?.neo4j.status === 'connected' ? t('Neo4j ready', 'Neo4jに接続済み')
            : t('Local matching', 'ローカルで照合');
  const showGraphNotice = analysis?.matching_notice ||
    (!matched && health?.neo4j.configured && health.neo4j.status !== 'connected' && !problem);
  const graphStatus = showGraphNotice ? t('Neo4j unavailable', 'Neo4jに接続できません') : null;
  const extraction = Object.values(analysis?.sources.extraction ?? {});
  let extractionDetail = '';
  if (mode === 'live') {
    if (extraction.length > 0) {
      const live = extraction.filter((source) => source === 'live').length;
      const cached = extraction.filter((source) => source === 'cached_live').length;
      extractionDetail = [live ? t(live + ' live', '新規 ' + live + '件') : '',
        cached ? t(cached + ' cached', '再利用 ' + cached + '件') : ''].filter(Boolean).join(' · ');
    } else if (!health?.nebius.configured) {
      extractionDetail = t('Key and model required', 'APIキーとモデルが必要です');
    }
  }
  return { matchLabel, graphStatus, extractionDetail, matched };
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

  return <LanguageContext.Provider value={{ language, setLanguage }}><Desk /></LanguageContext.Provider>;
}

function Desk() {
  const { language, setLanguage, t } = useLanguage();
  const desk = useDesk();
  const { scenario, analysis, cases, mode, stage, evidence, health } = desk;
  const [openGuest, setOpenGuest] = useState<string | null>(null);
  const [showGraph, setShowGraph] = useState(false);
  const [compare, setCompare] = useState(false);
  const [inspected, setInspected] = useState<string | null>(null);
  const { matchLabel, graphStatus, extractionDetail, matched } = useServices(desk);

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

  function find(uncached = false) {
    setOpenGuest(null);
    setShowGraph(false);
    clearView();
    desk.analyze(uncached);
  }

  function toggleRoom(room: string) {
    clearView();
    desk.toggleRoom(room);
  }

  const conflict = analysis?.conflict?.guests ?? [];
  const guest = scenario?.reservations.find((item) => item.guest === openGuest);
  const runUncached = mode === 'live' && health?.nebius.configured ? () => find(true) : undefined;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand" aria-label={t('Yakusoku', '約束')}>
            <span className="brand-mark"><KeyRound size={22} /></span>
            <strong>{t('yakusoku', '約束')}</strong>
          </div>
          <span className="shift">{t('Tonight', '今夜')} <i /> {t('Before check-in', 'チェックイン前')}</span>
          <div className="topbar-controls">
            <details className="preview-info">
              <summary className="preview-badge"><Eye size={14} />{t('Booking preview', '配室プレビュー')}</summary>
              <p>{t('Explore room moves for fictional bookings. The original assignments stay intact.',
                '架空の予約を使って部屋の変更案を確認できます。元の配室はそのままです。')}</p>
            </details>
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
                <button type="button" className="button button-quiet graph-button" onClick={() => setShowGraph(true)}>
                  <Network size={16} /> {t('View graph', 'グラフを表示')}
                </button>
                <button type="button" className="button button-quiet reset-button" onClick={() => pick('01')}>
                  <RotateCcw size={16} /> {t('Reset demo', 'デモをリセット')}
                </button>
              </>
            )}
            <label className="select-control language-control">
              <Languages size={16} className="language-icon" aria-hidden="true" />
              <span className="sr-only">{t('Language', '表示言語')}</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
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
          {scenario && (
            <div className="service-indicators" aria-label={t('Analysis services', '分析サービス')}>
              <div className="service">
                <span className="service-label"><Sparkles size={14} /> {t('Message extraction', 'メッセージ分析')}</span>
                <label className="select-control service-select">
                  <span className="sr-only">{t('Extraction mode', 'メッセージ分析モード')}</span>
                  <select value={mode} onChange={(event) => {
                    clearView();
                    desk.changeMode(event.target.value as Mode);
                  }}>
                    <option value="rehearsal">{t('Rehearsal · sample messages', 'リハーサル · サンプル')}</option>
                    <option value="live">{t('Live · Nebius Token Factory', 'ライブ · Nebius Token Factory')}</option>
                  </select>
                  <ChevronDown size={14} aria-hidden="true" />
                </label>
                {extractionDetail && <span className="service-note">{extractionDetail}</span>}
              </div>
              <div className="service" aria-label={t('Room matching status', '配室照合の状態')}>
                <span className="service-label"><Network size={14} /> {t('Room matching', '配室照合')}</span>
                <span className="service-value"><i className={'dot ' + (matched === 'skipped' || graphStatus ? 'amber' : 'green')} />{matchLabel}</span>
                {graphStatus && <span className="service-note">{graphStatus}</span>}
              </div>
            </div>
          )}
        </div>

        {scenario ? (
          <div className="desk-grid">
            <RoomBoard scenario={scenario} decision={analysis} compare={compare} inspectedRoom={inspected}
              toggleRoom={toggleRoom} inspectRoom={setInspected} />
            <Decision scenario={scenario} result={analysis} problem={desk.problem} stage={stage}
              compare={compare} toggleCompare={() => setCompare((value) => !value)}
              inspectedRoom={inspected} inspectRoom={setInspected}
              find={() => find()} runUncached={runUncached} retry={() => { clearView(); desk.retry(); }}
              rehearse={() => { clearView(); desk.switchAndAnalyze('rehearsal'); }}
              tryLive={() => { clearView(); desk.switchAndAnalyze('live'); }}
              restore={() => pick(scenario.case_id)} open={setOpenGuest} reopen={toggleRoom} />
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

        {scenario && <footer className="workspace-footer">
          <span><i className="dot green" /> {t('Fictional property · One night', '架空のホテル · 1泊分')}</span>
        </footer>}
      </main>
      {showGraph && <GraphDialog analysis={analysis} busy={Boolean(stage)} close={() => setShowGraph(false)}
        analyze={() => find()} openEvidence={(name) => { setShowGraph(false); setOpenGuest(name); }} />}
      {guest && scenario && (
        <EvidenceDrawer guest={guest} guests={scenario.reservations} evidence={evidence.get(guest.guest)}
          questions={analysis?.questions.filter((item) => item.guest === guest.guest) ?? []}
          conflict={conflict} open={setOpenGuest} close={() => setOpenGuest(null)} busy={Boolean(stage)}
          edit={(name, index, text) => { clearView(); desk.editMessage(name, index, text); }}
          analyze={() => find()} runUncached={runUncached} />
      )}
    </>
  );
}
