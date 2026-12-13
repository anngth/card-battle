import { LanguageSelect, useTranslation } from "../../i18n/locale";
import { abilityName, cardName, cardLine, deckText, factionText, typeText, type Translator } from "../../i18n/gameText";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CardType, PRACTICE_RULES, type PracticeCard, type PracticeChoice, type PracticeMove,
  type PracticeSideView, type PracticeView, type PracticeSeat,
} from "@tk/shared";
import CardArt from "../CardArt";
import GameCard, { CardStats, FactionMark } from "./GameCard";
import GameDialog from "./GameDialog";

type Selection = { zone: "hand" | "friendly" | "enemy"; cardId: string; revision: number };

const commanderName = (side: PracticeSideView, enemy: boolean, locale: string, t: Translator) =>
  locale === "vi" ? enemy ? t("practiceBot", { faction: factionText(side.faction, t) }) : t("you") : side.name;

function practiceLog(match: PracticeView, locale: string, t: Translator) {
  if (locale !== "vi" || !match.logEntries) return match.log;
  const side = (seat: PracticeSeat) => commanderName(match[seat], seat === "bot", locale, t);
  const card = (name: string) => cardName({ name }, locale);
  return match.logEntries.map((entry) => {
    switch (entry.kind) {
      case "supplyDue": return t(entry.kind, { side: side(entry.side) });
      case "drawLog":
      case "fullHandLog":
      case "supplyDamageLog": return t(entry.kind, { side: side(entry.side), count: entry.count });
      case "turnLog": return t(entry.kind, { side: side(entry.side), round: entry.round });
      case "playLog": return t(entry.kind, { side: side(entry.side), card: card(entry.card) });
      case "fallen": return t(entry.kind, { target: card(entry.card) });
      case "triggerLog": return t(entry.kind, { card: card(entry.card), skill: abilityName(entry.skill, locale) });
      case "attackLog": return t(entry.kind, { card: card(entry.card), target: entry.commander ? side(entry.commander) : card(entry.target) });
    }
  });
}

function Commander({ side, enemy, targetable, marked, onTarget }: {
  side: PracticeSideView;
  enemy?: boolean;
  targetable?: boolean;
  marked?: boolean;
  onTarget?: () => void;
}) {
  const { t, locale } = useTranslation();
  return (
    <div className="commander" data-faction={side.faction}>
      <div className="commander-name">
        <FactionMark faction={side.faction} />
        <div><strong>{commanderName(side, Boolean(enemy), locale, t)}</strong><span>{factionText(side.faction, t)}</span></div>
      </div>
      <div className="commander-stats">
        <span className="commander-hp"><b>{side.health}</b> {locale === "vi" ? "Máu" : "HP"}</span>
        {!enemy && <span className="commander-energy"><b>{side.energy}</b> {t("energy").toLowerCase()}</span>}
        <span>{t("inDeck", { count: side.deckCount })}</span>
        {enemy && <span>{t("inHand", { count: side.handCount })}</span>}
        {side.shortages > 0 && <span className="status-warning">{t("supply", { count: side.shortages })}</span>}
      </div>
      {targetable && <button className="game-button game-button--target" type="button" aria-pressed={marked}
        onClick={onTarget}>{t("targetCommander")}</button>}
    </div>
  );
}

function Field({ side, enemy, choices, selectedId, targetId, onUnit, onCommander }: {
  side: PracticeSideView;
  enemy?: boolean;
  choices?: PracticeChoice[];
  selectedId?: string;
  targetId?: string;
  onUnit: (cardId: string) => void;
  onCommander?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <section className={`battle-field ${enemy ? "battle-field--opponent" : "battle-field--friendly"}`}
      aria-label={t(enemy ? "enemyCommand" : "ownCommand")}>
      <Commander side={side} enemy={enemy} targetable={choices?.some((option) => option.targetId === "commander")}
        marked={targetId === "commander"} onTarget={onCommander} />
      <div className="unit-grid">
        {Array.from({ length: PRACTICE_RULES.boardLimit }, (_, index) => {
          const card = side.board[index];
          if (!card) return <div key={`empty-${index}`} className="unit-slot" aria-hidden="true"><span>◇</span></div>;
          const targetable = choices?.some((option) => option.targetId === card.id);
          const state = [card.guard ? t("guard") : "", enemy ? "" : t(card.ready ? "ready" : "resting")].filter(Boolean).join(" · ");
          return <GameCard key={card.id} card={card} variant="board" state={state} targetable={targetable}
            marked={targetable && targetId === card.id} selected={selectedId === card.id || undefined}
            onChoose={() => onUnit(card.id)} />;
        })}
      </div>
    </section>
  );
}

function BattleLog({ lines }: { lines: string[] }) {
  return <ol className="battle-log-lines">{lines.map((line, index) => <li key={index}>{line}</li>)}</ol>;
}

function SelectionDetails({ card, onClose }: { card: PracticeCard; onClose: () => void }) {
  const { t, locale } = useTranslation();
  return (
    <GameDialog title={cardName(card, locale)} onClose={onClose}>
      <CardArt card={card} className="card-detail-art" />
      <p className="detail-meta">{factionText(card.faction, t)} · {typeText(card.type, locale)} · {t("energyCount", { count: card.energyCost })}</p>
      <CardStats card={card} />
      {card.guard && <p>{t("guardProtection")}</p>}
      {card.description && <p>{cardLine(card.description, locale)}</p>}
    </GameDialog>
  );
}

export default function PracticeArena({ match, pending, error, onMove, onReplay, onDeck }: {
  match: PracticeView;
  pending: boolean;
  error: string | undefined;
  onMove: (move: PracticeMove) => void;
  onReplay: () => void;
  onDeck: () => void;
}) {
  const { t, locale } = useTranslation();
  const lines = practiceLog(match, locale, t);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [targetId, setTargetId] = useState<string>();
  const [dialog, setDialog] = useState<"log" | "details" | "surrender" | null>(null);
  const arena = useRef<HTMLElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const endTurn = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterMove = useRef(false);
  const selected = selection?.revision === match.revision ? selection : null;
  const source = selected && (selected.zone === "hand" ? match.hand
    : selected.zone === "friendly" ? match.player.board : match.bot.board).find(({ id }) => id === selected.cardId);
  const canAct = !match.result && !pending && match.active === "player";
  const options = canAct && source ? match.choices.filter(({ cardId }) => cardId === source.id) : [];
  const direct = options.find((option) => !option.targetId);
  const targets = options.filter((option) => option.targetId);
  const chosen = targets.find((option) => option.targetId === targetId);
  const targetName = chosen?.targetId === "commander" ? commanderName(match.bot, true, locale, t)
    : cardName({ name: match.bot.board.find(({ id }) => id === chosen?.targetId)?.name ?? "" }, locale);
  const result = match.result;
  const resultLabel = t(result?.winner === "player" ? "win" : result?.winner === "bot" ? "loss" : "draw");
  const guarded = selected?.zone === "friendly" && targets.length > 0 && match.bot.board.some((card) => card.guard);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [match.id, result]);
  useEffect(() => {
    if (focusAfterMove.current && !pending && !result) {
      endTurn.current?.focus({ preventScroll: true });
      focusAfterMove.current = false;
    }
  }, [pending, result, match.revision]);

  function clearSelection() {
    setSelection(null);
    setTargetId(undefined);
    setDialog(null);
  }

  function cancelSelection() {
    if (source) arena.current?.querySelector<HTMLButtonElement>(`[data-card-id="${CSS.escape(source.id)}"]`)?.focus();
    clearSelection();
  }

  function select(zone: Selection["zone"], cardId: string) {
    setTargetId(undefined);
    setSelection({ zone, cardId, revision: match.revision });
  }

  function selectTarget(id: string) {
    setTargetId(id);
    requestAnimationFrame(() => confirm.current?.focus({ preventScroll: true }));
  }

  function submit(move: PracticeMove) {
    focusAfterMove.current = true;
    clearSelection();
    onMove(move);
  }

  let selectionHint: string | undefined;
  if (source && selected?.zone !== "enemy" && !options.length && canAct) {
    if (selected?.zone === "friendly") selectionHint = t("unitCannotAttack");
    else if (source.energyCost > match.player.energy) selectionHint = t("notEnoughEnergy");
    else if (source.type !== CardType.STRATAGEM && match.player.board.length >= PRACTICE_RULES.boardLimit) selectionHint = t("boardFull");
    else selectionHint = t("noTarget");
  }
  const guidance = chosen ? t("targetSelected", { name: targetName }) : guarded ? t("guardChoose")
    : targets.length ? t("chooseMarked") : selectionHint;

  return (
    <main ref={arena} className={`arena-shell ${result ? "arena-shell--complete" : ""}`} onKeyDown={(event) => {
      if (event.key === "Escape" && !dialog && selected) cancelSelection();
    }}>
      <header className="arena-header game-width">
        <div className="arena-header-title">
          <Link className="game-button game-button--quiet" to="/" aria-label={t("backLobby")}>← <span>{t("lobby")}</span></Link>
          <div><h1 ref={result ? undefined : heading} tabIndex={-1}>{t("practiceBattlefield")}</h1><p>{deckText(match.deckName, match.player.faction, locale, t)}</p></div>
        </div>
        <LanguageSelect />
        <button type="button" className="game-button arena-log-toggle" onClick={() => setDialog("log")}>{t("battleLog")}</button>
      </header>

      <div className="arena-layout game-width">
        <div className="arena-main">
          {result && (
            <section className="match-result game-panel" aria-label={t("matchResult")}>
              <div>
                <h2 ref={heading} tabIndex={-1}>{resultLabel}</h2>
                <p>{t(result.reason === "surrender" ? "resultSurrender" : result.reason === "supply" ? "resultSupply" : "resultCombat")} · {t("oldRound", { round: match.round })}</p>
              </div>
              <div className="button-group">
                <button type="button" className="game-button game-button--primary" disabled={pending} onClick={onReplay}>{t("playAgain")}</button>
                <button type="button" className="game-button" disabled={pending} onClick={onDeck}>{t("changeDeck")}</button>
              </div>
            </section>
          )}

          <div className="arena-board">
            <Field side={match.bot} enemy choices={targets} selectedId={selected?.zone === "enemy" ? source?.id : undefined}
              targetId={chosen?.targetId} onCommander={() => selectTarget("commander")}
              onUnit={(id) => targets.some(({ targetId }) => targetId === id) ? selectTarget(id) : select("enemy", id)} />
            <div className="turn-strip" role="status">
              <span>{t("oldRound", { round: match.round })}</span>
              <strong>{t(result ? "matchComplete" : pending ? "resolving" : match.active === "player" ? "yourTurn" : "opponentTurn")}</strong>
            </div>
            <Field side={match.player} selectedId={selected?.zone === "friendly" ? source?.id : undefined}
              onUnit={(id) => select("friendly", id)} />
          </div>

          <section className="arena-hand" aria-label={t("yourHand")}>
            <div className="arena-hand-heading"><h2>{t("yourHand")}</h2><span>{match.hand.length} / {PRACTICE_RULES.handLimit}</span></div>
            <div className="hand-strip">
              {match.hand.map((card) => <GameCard key={card.id} variant="hand" card={card}
                state={canAct && match.choices.some(({ cardId }) => cardId === card.id) ? t("playable") : undefined}
                selected={selected?.zone === "hand" && card.id === source?.id} onChoose={() => select("hand", card.id)} />)}
              {match.hand.length === 0 && <p>{t("emptyHand")}</p>}
            </div>
          </section>
        </div>
        <aside className="arena-log game-panel" aria-label={t("recentActivity")}><h2>{t("battleLog")}</h2><BattleLog lines={lines} /></aside>
      </div>

      {result && error && <p className="game-alert game-width" role="alert">{error}</p>}
      {(source || !result) && (
        <footer className="arena-controls">
          <div className="game-width controls-inner">
            {error && !result && <p className="game-alert" role="alert">{error}</p>}
            {source && (
              <div className="control-context" aria-live="polite">
                <strong>{cardName(source, locale)}</strong>
                <span>{guidance}</span>
              </div>
            )}
            <div className="control-buttons">
              {chosen && <button type="button" ref={confirm} className="game-button game-button--primary"
                onClick={() => submit(chosen)}>
                {chosen.kind === "attack" ? t("confirmAttack") : t("confirmEnergy", { count: chosen.cost ?? 0 })}
              </button>}
              {direct && !chosen && <button type="button" className="game-button game-button--primary"
                onClick={() => submit(direct)}>{t("playCardEnergy", { count: direct.cost ?? 0 })}</button>}
              {source && (
                <>
                  <button type="button" className="game-button" onClick={() => setDialog("details")}>{t("inspectUnit")}</button>
                  <button type="button" className="game-button game-button--quiet" onClick={cancelSelection}
                    aria-label={t("cancelSelection")}>{t("cancel")}</button>
                </>
              )}
              {!source && !result && <button type="button" className="game-button game-button--quiet" disabled={!canAct}
                onClick={() => setDialog("surrender")}>{t("surrender")}</button>}
              {!result && <button type="button" ref={endTurn} className="game-button game-button--turn"
                disabled={!canAct} onClick={() => submit({ kind: "pass" })}>{t("endTurn")}</button>}
            </div>
          </div>
        </footer>
      )}
      <span className="sr-only" aria-live="polite">{lines.at(-1)}</span>
      {dialog === "log" && <GameDialog title={t("battleLog")} onClose={() => setDialog(null)}><BattleLog lines={lines} /></GameDialog>}
      {dialog === "details" && source && <SelectionDetails card={source} onClose={() => setDialog(null)} />}
      {dialog === "surrender" && (
        <GameDialog title={t("surrenderQuestion")} onClose={() => setDialog(null)}>
          <p>{t("surrenderEnds")}</p>
          <div className="button-group">
            <button type="button" className="game-button" onClick={() => setDialog(null)}>{t("keepPlaying")}</button>
            <button type="button" className="game-button game-button--danger" disabled={!canAct}
              onClick={() => submit({ kind: "surrender" })}>{t("confirmSurrender")}</button>
          </div>
        </GameDialog>
      )}
    </main>
  );
}
