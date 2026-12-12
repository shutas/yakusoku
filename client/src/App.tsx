import { useState } from 'react';
import { Building2, ChevronDown, FlaskConical, KeyRound, LoaderCircle, Network, RotateCcw, Sparkles } from 'lucide-react';
import { caseTitle } from './copy';
import { Decision } from './Decision';
import { EvidenceDrawer, Guests } from './Evidence';
import { RoomBoard } from './RoomBoard';
import type { Mode } from './types';
import { useDesk } from './useDesk';

function services(desk: ReturnType<typeof useDesk>) {
  const { analysis, health, mode, problem } = desk;
  const matched = analysis?.sources.matching;
  const matchLabel = matched === 'neo4j' ? 'Neo4j matching'
    : matched === 'local' ? 'Local matching'
      : matched === 'skipped' ? 'Awaiting clarification'
        : problem?.code === 'graph_parity_failed' ? 'Matching paused'
          : health?.neo4j.status === 'connected' ? 'Neo4j ready'
            : 'Local matching';
  const graphStatus = analysis?.matching_notice ?? (
    !matched && health?.neo4j.configured && health.neo4j.status !== 'connected' && !problem
      ? 'Neo4j unavailable' : null
  );
  const extraction = Object.values(analysis?.sources.extraction ?? {});
  let extractionDetail = '';
  if (mode === 'live') {
    if (extraction.length > 0) {
      const live = extraction.filter((source) => source === 'live').length;
      const cached = extraction.filter((source) => source === 'cached_live').length;
      extractionDetail = [live ? live + ' live' : '', cached ? cached + ' cached' : ''].filter(Boolean).join(' · ');
    } else if (!health?.nebius.configured) {
      extractionDetail = 'Key and model required';
    }
  }
  return { matchLabel, graphStatus, extractionDetail, matched };
}

export function App() {
  const desk = useDesk();
  const { scenario, analysis, cases, mode, stage, evidence, health } = desk;
  const [openGuest, setOpenGuest] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const [inspected, setInspected] = useState<string | null>(null);
  const { matchLabel, graphStatus, extractionDetail, matched } = services(desk);

  function clearView() {
    setCompare(false);
    setInspected(null);
  }

  function pick(id: string) {
    setOpenGuest(null);
    clearView();
    desk.loadCase(id);
  }

  function find(uncached = false) {
    setOpenGuest(null);
    clearView();
    desk.analyze(uncached);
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
          <div className="brand" aria-label="Yakusoku">
            <span className="brand-mark"><KeyRound size={22} /></span>
            <strong>yakusoku</strong>
            <span lang="ja" className="brand-kanji">約束</span>
          </div>
          <span className="shift">Tonight <i /> Before check-in</span>
          <div className="topbar-controls">
            <span className="preview-badge"><i className="dot amber" />Preview only</span>
            {scenario && (
              <>
                <label className="select-control case-control">
                  <span className="sr-only">Scenario</span>
                  <select value={scenario.case_id} onChange={(event) => pick(event.target.value)}>
                    {cases.map((item) => <option value={item.case_id} key={item.case_id}>{item.case_id} · {caseTitle[item.case_id] ?? item.case_id}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </label>
                <button type="button" className="button button-quiet reset-button" onClick={() => pick('01')}>
                  <RotateCcw size={16} /> Reset demo
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="workspace">
        <div className="workspace-intro">
          <div>
            <div className="property"><Building2 size={15} /> Aoyama House · Tokyo</div>
            <h1>Tonight’s room assignments</h1>
          </div>
          {scenario && (
            <div className="service-indicators" aria-label="Analysis services">
              <div className="service">
                <span className="service-label"><Sparkles size={14} /> Message extraction</span>
                <label className="select-control service-select">
                  <span className="sr-only">Extraction mode</span>
                  <select value={mode} onChange={(event) => {
                    clearView();
                    desk.changeMode(event.target.value as Mode);
                  }}>
                    <option value="rehearsal">Rehearsal · sample messages</option>
                    <option value="live">Live · Nebius Token Factory</option>
                  </select>
                  <ChevronDown size={14} aria-hidden="true" />
                </label>
                {extractionDetail && <span className="service-note">{extractionDetail}</span>}
              </div>
              <div className="service" aria-label="Room matching status">
                <span className="service-label"><Network size={14} /> Room matching</span>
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
              find={() => find()} retry={() => { clearView(); desk.retry(); }}
              rehearse={() => { clearView(); desk.switchAndAnalyze('rehearsal'); }}
              tryLive={() => { clearView(); desk.switchAndAnalyze('live'); }}
              restore={() => pick(scenario.case_id)} open={setOpenGuest} reopen={toggleRoom} />
            <Guests guests={scenario.reservations} evidence={evidence} conflict={conflict} open={setOpenGuest} />
          </div>
        ) : (
          <section className="panel loading-desk" role="status">
            {desk.loadError ? (
              <><span>Couldn’t load the front desk.</span><button type="button" className="button button-quiet" onClick={desk.reload}>Retry</button></>
            ) : <><LoaderCircle size={20} className="spin" /> Opening the front desk…</>}
          </section>
        )}

        {scenario && <footer className="workspace-footer">
          <span><i className="dot green" /> Fictional property · One night</span>
          {mode === 'live' && health?.nebius.configured && (
            <button className="text-button" type="button" disabled={Boolean(stage)} onClick={() => find(true)}>
              <FlaskConical size={15} /> Run uncached
            </button>
          )}
        </footer>}
      </main>
      {guest && scenario && (
        <EvidenceDrawer guest={guest} guests={scenario.reservations} evidence={evidence.get(guest.guest)}
          questions={analysis?.questions.filter((item) => item.guest === guest.guest) ?? []}
          conflict={conflict} open={setOpenGuest} close={() => setOpenGuest(null)} busy={Boolean(stage)}
          edit={(name, index, text) => { clearView(); desk.editMessage(name, index, text); }} analyze={() => find()} />
      )}
    </>
  );
}
