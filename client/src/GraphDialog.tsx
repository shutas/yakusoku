import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, House, Link2, MessageSquareText, Network, ShieldCheck, UserRound, X } from 'lucide-react';
import { featureLabel, stateLabel } from './copy';
import { localized, problemText, useLanguage } from './language';
import type { Bilingual } from './language';
import { bathroomLabel } from './RoomBoard';
import { deskGraph } from './roomGraph';
import type { Analysis, GraphEdge, GraphNode, GraphSnapshot, Problem, Scenario } from './types';

const lanes = [
  { kind: 'message', label: ['Messages', 'メッセージ'], Icon: MessageSquareText },
  { kind: 'guest', label: ['Guests', '宿泊者'], Icon: UserRound },
  { kind: 'commitment', label: ['Commitments', '確約・希望'], Icon: ShieldCheck },
  { kind: 'feature', label: ['Room features', '階数・設備'], Icon: Link2 },
  { kind: 'room', label: ['Rooms', '客室'], Icon: House },
] as const;

const relations: Record<GraphEdge['kind'], Bilingual> = {
  OFFERS: ['Room offers feature', '客室の条件'],
  HAS: ['Guest commitment', '確約・希望の内容'],
  HAS_MESSAGE: ['Guest conversation', '予約時のやり取り'],
  TENTATIVELY_IN: ['Tentative assignment', '現在の割り当て先'],
  REQUIRES_FEATURE: ['Required feature', '該当する客室条件'],
  SUPPORTED_BY: ['Supporting message', '該当メッセージ'],
};

interface Props {
  scenario: Scenario;
  analysis: Analysis | null;
  busy: boolean;
  problem: Problem | null;
  close: () => void;
  analyze: () => void;
  openEvidence: (guest: string) => void;
}

export function GraphDialog({ scenario, analysis, busy, problem, close, analyze, openEvidence }: Props) {
  const { language, t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const fromNeo4j = Boolean(analysis?.graph && analysis.sources.matching === 'neo4j');
  const snapshot = useMemo(() => analysis?.graph ?? deskGraph(scenario, analysis?.commitments ?? []), [analysis, scenario]);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  function dismiss() {
    dialog.current?.close();
    close();
  }

  return (
    <dialog className="graph-dialog" ref={dialog} aria-labelledby="graph-heading" onCancel={(event) => {
      event.preventDefault();
      dismiss();
    }}>
      <header className="graph-header">
        <div className="panel-heading">
          <span className="panel-icon"><Network size={21} /></span>
          <div>
            <h2 id="graph-heading">{t('Room graph', '宿泊者と客室の関係図')}</h2>
            <p>{fromNeo4j ? t('Neo4j · Latest room check', '直近の部屋割り確認結果')
              : t('Current room board and booking evidence', '現在の部屋割りと予約時のメッセージ')}</p>
          </div>
        </div>
        <button type="button" className="icon-button" aria-label={t('Close graph', '関係図を閉じる')} onClick={dismiss}><X size={21} /></button>
      </header>
      <GraphContent key={analysis?.revision ?? 'board'} snapshot={snapshot} fromNeo4j={fromNeo4j}
        eligible={analysis?.eligible ?? null} openEvidence={openEvidence} />
      {!analysis && (
        <footer className="graph-footer">
          {problem ? (
            <>
              <p role="alert">{problemText(problem, language)}</p>
              <button type="button" className="button button-quiet" onClick={dismiss}>{t('Back to desk', 'フロント画面に戻る')}</button>
            </>
          ) : (
            <button type="button" className="button button-primary" onClick={analyze} disabled={busy}>
              {busy ? t('Checking room assignments…', '部屋割りを確認中…') : t('Check assignments', '部屋割りを確認')} <ArrowRight size={16} />
            </button>
          )}
        </footer>
      )}
    </dialog>
  );
}

interface GraphContentProps {
  snapshot: GraphSnapshot;
  fromNeo4j: boolean;
  eligible: Analysis['eligible'];
  openEvidence: (guest: string) => void;
}

function GraphContent({ snapshot, fromNeo4j, eligible, openEvidence }: GraphContentProps) {
  const { language, t, name } = useLanguage();
  const [selected, setSelected] = useState<string | null>(null);
  const nodes = new Map(snapshot.nodes.map((node) => [node.id, node]));
  const picked = selected ? nodes.get(selected) : undefined;
  const connected = picked ? snapshot.edges.filter((edge) => edge.from === picked.id || edge.to === picked.id) : [];
  const neighbors = new Set(connected.map((edge) => edge.from === selected ? edge.to : edge.from));
  const eligibleRooms = picked?.kind === 'guest' ? eligible?.[picked.guest] : undefined;
  const board = useRef<HTMLDivElement>(null);
  const marker = useId();
  const [drawing, setDrawing] = useState({ width: 1, height: 1, paths: [] as { d: string; from: string; to: string }[] });

  useLayoutEffect(() => {
    const canvas = board.current;
    if (!canvas) return;
    function measure() {
      if (!canvas) return;
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const bounds = new Map(Array.from(canvas.querySelectorAll<HTMLElement>('[data-graph-node]'), (node) =>
        [node.dataset.graphNode, node.getBoundingClientRect()] as const));
      const paths = snapshot.edges.flatMap(({ from, to }) => {
        const source = bounds.get(from);
        const target = bounds.get(to);
        if (!source || !target) return [];
        const direction = source.left < target.left ? 1 : -1;
        const x1 = (direction > 0 ? source.right : source.left) - box.left;
        const x2 = (direction > 0 ? target.left : target.right) - box.left - 4 * direction;
        const y1 = source.top - box.top + source.height / 2;
        const y2 = target.top - box.top + target.height / 2;
        const bend = (x2 - x1) * 0.45;
        return [{ d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`, from, to }];
      });
      setDrawing({ width: box.width, height: box.height, paths });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    for (const node of canvas.querySelectorAll('[data-graph-node]')) observer.observe(node);
    return () => observer.disconnect();
  }, [snapshot, language]);

  function label(node: GraphNode): string {
    switch (node.kind) {
      case 'guest': return name(node.guest);
      case 'room': return t('Room ' + node.room, node.room + '号室');
      case 'message': return t(name(node.guest) + ' · Message ' + node.index, name(node.guest) + '様・' + node.index + '通目');
      default: return localized(featureLabel[node.feature], language);
    }
  }
  function note(node: GraphNode): string {
    if (node.kind === 'commitment') return localized(stateLabel[node.state], language);
    if (node.kind === 'room') {
      if (node.occupied) return t('Occupied', '滞在中');
      return node.available ? bathroomLabel(node.bathroom, language) : t('Out of service', '利用停止中');
    }
    return '';
  }

  return (
    <div className="graph-content">
      <div className="graph-summary">
        <span><i className={'dot ' + (fromNeo4j ? 'green' : 'occupied-dot')} />
          {fromNeo4j ? t('Recorded from Neo4j', 'Neo4jから取得') : t('Local room graph', '画面の情報から作成')}
        </span>
        <span>{t(snapshot.nodes.length + ' nodes · ' + snapshot.edges.length + ' connections',
          '項目 ' + snapshot.nodes.length + '件・つながり ' + snapshot.edges.length + '件')}</span>
      </div>
      <div className="graph-scroll" tabIndex={0} aria-label={t('Scrollable room graph', '関係図の表示領域')}>
        <div ref={board} className="graph-board">
          <svg className="graph-lines" viewBox={`0 0 ${drawing.width} ${drawing.height}`} aria-hidden="true">
            <defs><marker id={marker} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M 0 0 L 8 4 L 0 8 z" />
            </marker></defs>
            {drawing.paths.map((edge) => (
              <path key={edge.from + ':' + edge.to} d={edge.d} markerEnd={`url(#${marker})`}
                className={selected ? edge.from === selected || edge.to === selected ? 'highlight' : 'dim' : undefined} />
            ))}
          </svg>
          {lanes.map(({ kind, label: lane, Icon }) => (
            <section className="graph-lane" key={kind} aria-label={localized(lane, language)}>
              <h3><Icon size={14} />{localized(lane, language)}</h3>
              <div className="graph-lane-nodes">
                {snapshot.nodes.filter((node) => node.kind === kind).map((node) => (
                  <button type="button" className={`graph-node graph-node-${kind}${node.kind === 'room' && node.occupied ? ' graph-node-occupied' : ''}${selected && neighbors.has(node.id) ? ' related' : ''}`}
                    data-graph-node={node.id} data-commitment-state={node.kind === 'commitment' ? node.state : undefined}
                    key={node.id} aria-pressed={selected === node.id}
                    onClick={() => setSelected(node.id)}>
                    <strong>{label(node)}</strong>
                    {note(node) && <small>{note(node)}</small>}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="graph-details" aria-live="polite">
        {picked ? (
          <>
            <div className="graph-details-heading">
              <div>
                <h3>{label(picked)}</h3>
                {picked.kind === 'room' && <p>{t('Floor ' + picked.floor, picked.floor + '階')}{t(' · ', '・')}{bathroomLabel(picked.bathroom, language)}
                  {picked.occupied && t(' · Guest checked in', '・チェックイン済み')}</p>}
              </div>
              {'guest' in picked && <button type="button" className="text-button" onClick={() => openEvidence(picked.guest)}>
                <MessageSquareText size={15} />{t('Open booking chat', 'やり取りを見る')}
              </button>}
            </div>
            {eligibleRooms && <p className="graph-eligible">
              {t('Eligible rooms · ' + (eligibleRooms.join(' / ') || 'None'),
                '条件に合う客室 ' + (eligibleRooms.map((room) => room + '号室').join('、') || 'なし'))}
            </p>}
            <ul className="graph-links">
              {connected.map((edge) => {
                const direction = edge.from === selected ? '→' : '←';
                const neighbor = nodes.get(edge.from === selected ? edge.to : edge.from);
                return neighbor && <li key={edge.from + ':' + edge.to}>
                  <button type="button" className="text-button" onClick={() => setSelected(neighbor.id)}>
                    {direction} {label(neighbor)}
                  </button><span>{localized(relations[edge.kind], language)}</span>
                </li>;
              })}
            </ul>
          </>
        ) : (
          <p>{t('Select a guest or room to follow its connections.', '宿泊者や客室を選ぶと、関連する項目を確認できます。')}</p>
        )}
      </div>
    </div>
  );
}
