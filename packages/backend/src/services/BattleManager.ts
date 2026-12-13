import { randomInt } from "node:crypto";
import { FastifyInstance } from "fastify";
import { WebSocket } from "@fastify/websocket";
import type {
  BattleState,
  BattleActionPayload,
  Card,
  AbilityContext,
  AbilityResult,
} from "@tk/shared";
import {
  BattleStatus,
  BattleType,
  BattleAction,
  AbilityTrigger, AbilityTarget, BattleActionSchema, CardType, calculateDamage,
  GAME_CONFIG,
} from "@tk/shared";
import { db } from "../db/init";
import { users, decks, battles, userStats, cards } from "../db/schema";
import { and, eq, inArray, isNull, sql, TransactionRollbackError } from "drizzle-orm";
import { config } from "../config";
import { AbilityExecutor } from "./AbilityExecutor";
import { beginRankedTurn, canRankedAttack, dealRankedDeck, getCardAbilities, getRankedCardPlays } from "./rankedRules";
import { toBattleView } from "./battleView";

type BattleMessage =
  | { type: "battle_start" | "state_update"; battle: BattleState }
  | { type: "battle_end"; battle: BattleState; winnerId?: string; reason?: "opponent_disconnected" }
  | { type: "ability_executed"; battleId: string; result: AbilityResult }
  | { type: "error"; code: string; message: string };

interface PlayerConnection {
  userId: string;
  username: string;
  socket: WebSocket;
  battleId?: string;
}

interface QueueEntry {
  userId: string;
  deckId: string;
  connection: PlayerConnection;
  status: "validating" | "waiting" | "pairing";
}

export class BattleManager {
  private connections: Map<string, PlayerConnection> = new Map();
  private battles: Map<string, BattleState> = new Map();
  private matchmaking: Map<string, QueueEntry> = new Map();
  private abilityExecutors: Map<string, AbilityExecutor> = new Map();

  constructor(private fastify: FastifyInstance) {
    this.setupWebSocket();
  }

  /**
   * Get or create AbilityExecutor for a battle
   */
  private getAbilityExecutor(battleId: string): AbilityExecutor {
    let executor = this.abilityExecutors.get(battleId);
    if (!executor) {
      executor = new AbilityExecutor();
      this.abilityExecutors.set(battleId, executor);
    }
    return executor;
  }

  /**
   * Clean up AbilityExecutor when battle ends
   */
  private cleanupBattle(battleId: string): void {
    this.abilityExecutors.delete(battleId);
  }

  /**
   * Release all in-memory state of a finished battle. Must run after the final
   * broadcast (broadcastToBattle looks the battle up in this map).
   */
  private finalizeBattle(battleId: string): void {
    const battle = this.battles.get(battleId);
    if (battle) {
      for (const id of [battle.player1.userId, battle.player2.userId]) {
        const conn = this.connections.get(id);
        if (conn && conn.battleId === battleId) conn.battleId = undefined;
      }
    }
    this.battles.delete(battleId);
    this.abilityExecutors.delete(battleId);
  }

  private setupWebSocket() {
    this.fastify.get(
      "/ws/battle",
      { websocket: true },
      (socket) => {
        let playerConnection: PlayerConnection | null = null;

        const authTimeout = setTimeout(() => {
          if (!playerConnection) {
            try {
              socket.send(
                JSON.stringify({
                  type: "error",
                  code: "auth_timeout",
                  message: "Authentication timeout",
                }),
              );
              socket.close(4001, "auth_timeout");
            } catch {
              // ignore
            }
          }
        }, 10_000);

        socket.on("message", async (message: Buffer | string) => {
          try {
            const data = JSON.parse(message.toString());

            if (!playerConnection) {
              if (
                data?.type !== "auth" ||
                typeof data.token !== "string" ||
                data.token.length === 0
              ) {
                clearTimeout(authTimeout);
                socket.send(
                  JSON.stringify({
                    type: "error",
                    code: "unauthenticated",
                    message: "Authenticate first",
                  }),
                );
                socket.close();
                return;
              }

              const user = await this.validateToken(data.token);
              clearTimeout(authTimeout);

              if (!user) {
                socket.send(
                  JSON.stringify({
                    type: "error",
                    code: "invalid_token",
                    message: "Invalid or expired token",
                  }),
                );
                socket.close();
                return;
              }

              if (socket.readyState !== 1) return;

              playerConnection = {
                userId: user.userId,
                username: user.username,
                socket: socket,
              };
              // Replace any previous connection of this user (reconnect): keep the
              // battle/queue state on the new connection and close the old socket.
              const previous = this.connections.get(user.userId);
              if (previous) {
                playerConnection.battleId = previous.battleId;
                const queued = this.matchmaking.get(user.userId);
                if (queued) queued.connection = playerConnection;
                this.connections.set(user.userId, playerConnection);
                try {
                  previous.socket.close(4000, "replaced");
                } catch {
                  // ignore
                }
              } else {
                this.connections.set(user.userId, playerConnection);
              }

              this.fastify.log.info(`Player ${user.username} connected`);
              socket.send(
                JSON.stringify({
                  type: "authenticated",
                  userId: user.userId,
                  username: user.username,
                }),
              );
              return;
            }

            await this.handleMessage(playerConnection, data);
          } catch (err) {
            this.fastify.log.error(`WebSocket error: ${String(err)}`);
            socket.send(
              JSON.stringify({
                type: "error",
                code: "invalid_message",
                message: "Invalid message format",
              }),
            );
          }
        });

        socket.on("close", () => {
          clearTimeout(authTimeout);
          if (playerConnection) {
            void this.handleDisconnect(playerConnection);
          }
        });
      },
    );
  }

  private async validateToken(
    token: string,
  ): Promise<{ userId: string; username: string } | null> {
    try {
      const decoded = this.fastify.jwt.verify(token) as {
        userId: string;
        username?: string;
        type?: string;
      };

      if (decoded.type !== "access") return null;

      if (!decoded.username) {
        const [user] = await db
          .select({ username: users.username })
          .from(users)
          .where(eq(users.id, decoded.userId));
        if (!user) return null;
        return { userId: decoded.userId, username: user.username };
      }

      return { userId: decoded.userId, username: decoded.username };
    } catch {
      return null;
    }
  }

  private async handleDisconnect(closed: PlayerConnection) {
    const userId = closed.userId;
    const connection = this.connections.get(userId);
    // Ignore close events of sockets that were already replaced by a reconnect.
    if (!connection || connection !== closed) return;

    this.fastify.log.info(`Player ${connection.username} disconnected`);
    this.matchmaking.delete(userId);
    this.connections.delete(userId);

    const battle = connection.battleId && this.battles.get(connection.battleId);
    if (!battle || battle.status !== BattleStatus.IN_PROGRESS) return;

    battle.status = BattleStatus.ABANDONED;
    battle.winnerId = battle.player1.userId === userId ? battle.player2.userId : battle.player1.userId;
    battle.endedAt = new Date();
    await this.finishBattle(battle, "opponent_disconnected");
  }

  private async handleMessage(
    connection: PlayerConnection,
    data: { type: string; payload?: unknown },
  ) {
    if (this.connections.get(connection.userId) !== connection) return;
    const { type, payload } = data;

    switch (type) {
      case "queue":
        await this.handleQueue(
          connection,
          payload as { deckId: string },
        );
        break;
      case "action": {
        const parsed = BattleActionSchema.safeParse(payload);
        if (parsed.success) await this.handleBattleAction(connection, parsed.data);
        else connection.socket.send(JSON.stringify({ type: "error", code: "invalid_action", message: "Unknown action" }));
        break;
      }
      case "leave":
        await this.handleLeave(connection);
        break;
      default:
        connection.socket.send(
          JSON.stringify({
            type: "error",
            code: "unknown_type",
            message: "Unknown message type",
          }),
        );
    }
  }

  private async handleQueue(
    connection: PlayerConnection,
    payload: { deckId: string },
  ) {
    const { userId } = connection;
    if (connection.battleId) {
      this.sendBattleMessage(connection, {
        type: "error", code: "already_in_battle", message: "You are already in a battle",
      });
      return;
    }
    if (this.matchmaking.has(userId)) return;

    // Only allow queueing with a deck owned by the authenticated user.
    const deckId = typeof payload?.deckId === "string" ? payload.deckId : "";
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        deckId,
      );
    // Register the request before awaiting the database so leave can cancel validation too.
    const entry: QueueEntry = { userId, deckId, connection, status: "validating" };
    this.matchmaking.set(userId, entry);
    try {
      const [ownedDeck] = isUuid
        ? await db
            .select({ id: decks.id })
            .from(decks)
            .where(and(eq(decks.id, deckId), eq(decks.userId, userId)))
        : [];
      if (!this.isQueued(entry)) return;
      if (!ownedDeck) {
        this.matchmaking.delete(userId);
        this.sendBattleMessage(entry.connection, {
          type: "error", code: "invalid_deck", message: "Deck not found",
        });
        return;
      }
    } catch (err) {
      this.failMatchmaking([entry], err);
      return;
    }
    await this.matchOrWait(entry);
  }

  private isQueued(entry: QueueEntry): boolean {
    return this.matchmaking.get(entry.userId) === entry &&
      this.connections.get(entry.userId) === entry.connection &&
      entry.connection.socket.readyState === 1;
  }

  private async matchOrWait(entry: QueueEntry): Promise<void> {
    if (!this.isQueued(entry)) return;
    const opponent = [...this.matchmaking.values()].find((candidate) =>
      candidate !== entry && candidate.status === "waiting" && this.isQueued(candidate)
    );
    if (!opponent) {
      entry.status = "waiting";
      entry.connection.socket.send(JSON.stringify({ type: "queue_status", inQueue: true, position: 1 }));
      return;
    }

    const pair = [opponent, entry];
    for (const player of pair) player.status = "pairing";
    const battleId = crypto.randomUUID();
    const canStart = () => pair.every((player) => this.isQueued(player));
    try {
      const [first, second] = randomInt(2) === 0 ? pair : [...pair].reverse();
      const battle = await this.createBattle(
        battleId, first.userId, second.userId, first.deckId, second.deckId, canStart,
      );
      if (battle && canStart()) {
        for (const player of pair) {
          this.matchmaking.delete(player.userId);
          player.connection.battleId = battleId;
        }
        this.battles.set(battleId, battle);
        this.broadcastToBattle(battleId, { type: "battle_start", battle });
        return;
      }

      // A cancellation can still arrive while PostgreSQL commits the insert.
      if (battle) await db.delete(battles).where(eq(battles.id, battleId));
    } catch (err) {
      this.failMatchmaking(pair, err);
      return;
    }

    const remaining = pair.find((player) => this.isQueued(player));
    if (remaining) await this.matchOrWait(remaining);
  }

  private failMatchmaking(entries: QueueEntry[], error: unknown) {
    this.fastify.log.error(error);
    for (const entry of entries) {
      if (this.matchmaking.get(entry.userId) !== entry) continue;
      this.matchmaking.delete(entry.userId);
      this.sendBattleMessage(entry.connection, {
        type: "error", code: "matchmaking_failed", message: "Could not start the battle, please queue again",
      });
    }
  }

  private async createBattle(
    id: string,
    player1Id: string,
    player2Id: string,
    deck1Id: string,
    deck2Id: string,
    canStart: () => boolean,
  ): Promise<BattleState | null> {
    // Query usernames
    const [user1] = await db
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, player1Id));
    const [user2] = await db
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, player2Id));

    const player1Username = user1?.username || "Player 1";
    const player2Username = user2?.username || "Player 2";

    const player1Hand = dealRankedDeck(await this.loadRankedDeck(deck1Id));
    const player2Hand = dealRankedDeck(await this.loadRankedDeck(deck2Id));

    const battle: BattleState = {
      id,
      type: BattleType.RANKED,
      status: BattleStatus.IN_PROGRESS,
      player1: {
        userId: player1Id,
        username: player1Username,
        deckId: deck1Id,
        health: config.game.initialHealth,
        energy: 1,
        ...player1Hand, spentAttackers: [],
        board: [],
        graveyard: [],
      },
      player2: {
        userId: player2Id,
        username: player2Username,
        deckId: deck2Id,
        health: config.game.initialHealth,
        energy: 0,
        ...player2Hand, spentAttackers: [],
        board: [],
        graveyard: [],
      },
      currentTurn: 1,
      turnNumber: 1,
      turnTimer: config.game.turnTimeSeconds,
      createdAt: new Date(),
      startedAt: new Date(),
    };

    if (!canStart()) return null;
    try {
      await db.transaction(async (tx) => {
        await tx.insert(battles).values({
          id,
          type: battle.type,
          player1Id,
          player2Id,
          player1DeckId: deck1Id,
          player2DeckId: deck2Id,
          startedAt: battle.startedAt,
        });
        if (!canStart()) tx.rollback();
      });
    } catch (err) {
      if (err instanceof TransactionRollbackError) return null;
      throw err;
    }

    return battle;
  }

  private async loadRankedDeck(deckId: string): Promise<Card[]> {
    const [deck] = await db
      .select({ cards: decks.cards })
      .from(decks)
      .where(eq(decks.id, deckId));
    const handCardIds = deck?.cards;
    if (!handCardIds || handCardIds.length < GAME_CONFIG.MIN_DECK_SIZE || handCardIds.length > GAME_CONFIG.MAX_DECK_SIZE) {
      throw new Error("Deck has too few cards for an opening hand");
    }

    const handCards = await db.select().from(cards).where(inArray(cards.id, handCardIds));
    const byId = new Map(handCards.map((card) => [card.id, card]));
    return handCardIds.map((id) => {
      const card = byId.get(id);
      if (!card) throw new Error("Deck contains an unavailable card");
      return {
        id: crypto.randomUUID(),
        name: card.name,
        type: card.type as Card["type"],
        faction: card.faction as Card["faction"],
        rarity: card.rarity as Card["rarity"],
        energyCost: card.energyCost,
        attack: card.attack,
        defense: card.defense,
        health: card.health,
        maxHealth: card.health,
        morale: card.morale,
        abilities: (card.abilities as Card["abilities"]) || [],
        imageUrl: card.imageUrl || undefined,
        flavorText: card.flavorText || undefined,
        era: card.era as Card["era"],
      };
    });
  }

  private sendBattleMessage(connection: PlayerConnection, message: BattleMessage) {
    if (connection.socket.readyState !== 1) return;
    const view = "battle" in message
      ? { ...message, battle: toBattleView(message.battle, connection.userId) }
      : message;
    connection.socket.send(JSON.stringify(view));
  }

  private broadcastToBattle(battleId: string, message: BattleMessage) {
    const battle = this.battles.get(battleId);
    if (!battle) return;

    const player1Conn = this.connections.get(battle.player1.userId);
    const player2Conn = this.connections.get(battle.player2.userId);

    for (const conn of [player1Conn, player2Conn]) {
      if (conn) this.sendBattleMessage(conn, message);
    }
  }

  private async handleBattleAction(
    connection: PlayerConnection,
    payload: BattleActionPayload,
  ) {
    const battleId = connection.battleId;
    if (!battleId) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: "not_in_battle",
          message: "You are not in a battle",
        }),
      );
      return;
    }

    const battle = this.battles.get(battleId);
    if (!battle) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: "battle_not_found",
          message: "Battle not found",
        }),
      );
      return;
    }

    if (battle.status !== BattleStatus.IN_PROGRESS) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: "battle_ended",
          message: "This battle has already ended",
        }),
      );
      return;
    }

    const isPlayer1 = battle.player1.userId === connection.userId;
    const isCurrentPlayer =
      (battle.currentTurn === 1 && isPlayer1) ||
      (battle.currentTurn === 2 && !isPlayer1);

    if (!isCurrentPlayer && payload.action !== BattleAction.SURRENDER) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: "not_your_turn",
          message: "It is not your turn",
        }),
      );
      return;
    }

    const result = this.processAction(battle, connection.userId, payload);

    if (!result.success) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: result.code ?? "invalid_action",
          message: result.error,
        }),
      );
      return;
    }

    // Broadcast ability results if any
    if (result.abilityResults && result.abilityResults.length > 0) {
      for (const abilityResult of result.abilityResults) {
        if (abilityResult.success) {
          this.broadcastToBattle(battleId, {
            type: "ability_executed",
            battleId,
            result: abilityResult,
          });
        }
      }
    }

    if ((battle.status as BattleStatus) === BattleStatus.COMPLETED) {
      await this.finishBattle(battle);
    } else {
      this.broadcastToBattle(battleId, { type: "state_update", battle });
    }
  }

  private processAction(
    battle: BattleState,
    userId: string,
    payload: BattleActionPayload,
  ): { success: boolean; error?: string; code?: string; abilityResults?: AbilityResult[] } {
    const isPlayer1 = battle.player1.userId === userId;
    const currentPlayer = isPlayer1 ? battle.player1 : battle.player2;
    const opponent = isPlayer1 ? battle.player2 : battle.player1;
    const executor = this.getAbilityExecutor(battle.id);
    const abilityResults: AbilityResult[] = [];

    switch (payload.action) {
      case BattleAction.PLAY_CARD: {
        const cardIndex = currentPlayer.hand.findIndex(
          (c) => c.id === payload.cardId,
        );
        if (cardIndex === -1)
          return { success: false, error: "Card not in hand" };

        const card = currentPlayer.hand[cardIndex];
        if (currentPlayer.energy < card.energyCost)
          return { success: false, code: "not_enough_energy", error: "Not enough energy" };
        const stratagem = card.type === CardType.STRATAGEM;
        if (!stratagem && currentPlayer.board.length >= config.game.maxBoardSize)
          return { success: false, code: "board_full", error: "Board is full" };
        const play = getRankedCardPlays(card, currentPlayer, opponent.board)
          .find((option) => option.targetId === payload.targetId);
        if (!play) return { success: false, code: "no_target", error: "No legal play for that target" };

        currentPlayer.energy -= card.energyCost;
        currentPlayer.hand.splice(cardIndex, 1);
        if (stratagem) currentPlayer.graveyard.push(card);
        else {
          currentPlayer.board.push(card);
          (currentPlayer.spentAttackers ??= []).push(card.id);
        }

        // Apply PASSIVE abilities when card enters board
        const passiveAbilities = getCardAbilities(
          card,
          AbilityTrigger.PASSIVE,
        );
        for (const ability of passiveAbilities) {
          const context: AbilityContext = {
            battleId: battle.id,
            sourceCardId: card.id,
            sourcePlayerId: userId,
            ability,
          };
          const result = this.executeRankedAbility(battle, context);
          abilityResults.push(result);
        }

        // Execute ON_PLAY abilities
        for (const ability of play.abilities) {
          const context: AbilityContext = { battleId: battle.id, sourceCardId: card.id,
            sourcePlayerId: userId, ability,
            selectedTargetId: ability.target === AbilityTarget.SINGLE_ENEMY ? play.targetId : undefined };
          const result = this.executeRankedAbility(battle, context);
          abilityResults.push(result);
        }

        return { success: true, abilityResults };
      }

      case BattleAction.ATTACK: {
        const attacker = currentPlayer.board.find(
          (c) => c?.id === payload.attackerId,
        );
        if (!attacker)
          return { success: false, error: "Attacker not found on board" };

        if (!canRankedAttack(currentPlayer, attacker))
          return { success: false, code: "attack_unavailable", error: "This unit cannot attack this turn" };
        const target = opponent.board.find((unit) => unit.id === payload.targetId && unit.health > 0);
        if (!target && opponent.userId !== payload.targetId)
          return { success: false, code: "no_target", error: "Invalid target" };
        (currentPlayer.spentAttackers ??= []).push(attacker.id);

        // Execute ON_ATTACK abilities before damage calculation
        const onAttackAbilities = getCardAbilities(
          attacker,
          AbilityTrigger.ON_ATTACK,
        );
        for (const ability of onAttackAbilities) {
          const context: AbilityContext = {
            battleId: battle.id,
            sourceCardId: attacker.id,
            sourcePlayerId: userId,
            ability,
            selectedTargetId: payload.targetId,
          };
          const result = this.executeRankedAbility(battle, context);
          abilityResults.push(result);
        }

        if (!currentPlayer.board.includes(attacker) || (target && !opponent.board.includes(target))) return { success: true, abilityResults };
        if (!target) {
          opponent.health = Math.max(0, opponent.health - attacker.attack);
          if (opponent.health <= 0) {
            battle.status = BattleStatus.COMPLETED;
            battle.winnerId = userId;
            battle.endedAt = new Date();
            this.cleanupBattle(battle.id);
          }
        } else {
          target.health -= calculateDamage(attacker.attack, Math.max(0, Math.min(10, target.defense)));
          if (target.attack > 0) attacker.health -= calculateDamage(target.attack, Math.max(0, Math.min(10, attacker.defense)));

          const fallen = [[target, opponent], [attacker, currentPlayer]] as const;
          for (const [unit, owner] of fallen) {
            if (unit.health > 0) continue;
            unit.health = 0;
            this.removePassiveEffects(battle, unit, owner.userId);
            owner.board.splice(owner.board.indexOf(unit), 1);
            owner.graveyard.push(unit);
          }
          for (const [unit, owner] of fallen) {
            if (unit.health > 0) continue;
            for (const ability of getCardAbilities(unit, AbilityTrigger.ON_DEATH)) {
              abilityResults.push(this.executeRankedAbility(battle, {
                battleId: battle.id, sourceCardId: unit.id, sourcePlayerId: owner.userId, ability,
              }));
            }
          }
        }
        return { success: true, abilityResults };
      }

      case BattleAction.END_TURN: {
        // Process ON_TURN_END abilities for current player
        for (const card of [...currentPlayer.board]) {
          if (card.health <= 0) continue;
          const onTurnEndAbilities = getCardAbilities(
            card,
            AbilityTrigger.ON_TURN_END,
          );
          for (const ability of onTurnEndAbilities) {
            const context: AbilityContext = {
              battleId: battle.id,
              sourceCardId: card.id,
              sourcePlayerId: userId,
              ability,
            };
            const result = this.executeRankedAbility(battle, context);
            abilityResults.push(result);
          }
        }

        // Process buff durations and cooldowns at turn end
        executor.processTurnEnd(battle, userId);

        battle.currentTurn = battle.currentTurn === 1 ? 2 : 1;
        battle.turnNumber++;
        battle.turnTimer = config.game.turnTimeSeconds;

        const nextPlayer =
          battle.currentTurn === 1 ? battle.player1 : battle.player2;
        beginRankedTurn(nextPlayer, battle.turnNumber);
        if (nextPlayer.health === 0) {
          battle.status = BattleStatus.COMPLETED;
          battle.winnerId = currentPlayer.userId;
          battle.endedAt = new Date();
          this.cleanupBattle(battle.id);
          return { success: true, abilityResults };
        }

        // Process ON_TURN_START abilities for next player
        for (const card of [...nextPlayer.board]) {
          if (card.health <= 0) continue;
          const onTurnStartAbilities = getCardAbilities(
            card,
            AbilityTrigger.ON_TURN_START,
          );
          for (const ability of onTurnStartAbilities) {
            const context: AbilityContext = {
              battleId: battle.id,
              sourceCardId: card.id,
              sourcePlayerId: nextPlayer.userId,
              ability,
            };
            const result = this.executeRankedAbility(battle, context);
            abilityResults.push(result);
          }
        }

        return { success: true, abilityResults };
      }

      case BattleAction.USE_ABILITY:
        return { success: false, code: "automatic_skill", error: "Skills trigger automatically" };

      case BattleAction.SURRENDER: {
        battle.status = BattleStatus.COMPLETED;
        battle.winnerId = isPlayer1
          ? battle.player2.userId
          : battle.player1.userId;
        battle.endedAt = new Date();
        this.cleanupBattle(battle.id);
        return { success: true };
      }

      default:
        return { success: false, error: "Unknown action" };
    }
  }

  private executeRankedAbility(battle: BattleState, context: AbilityContext): AbilityResult {
    const before = [battle.player1, battle.player2].flatMap((owner) =>
      owner.board.map((unit) => ({ unit, owner })));
    const result = this.getAbilityExecutor(battle.id).execute(battle, context);
    for (const { unit, owner } of before) {
      if (!result.stateChanges.some((change) => change.type === "death" && change.targetId === unit.id)) continue;
      this.removePassiveEffects(battle, unit, owner.userId);
      for (const ability of getCardAbilities(unit, AbilityTrigger.ON_DEATH)) {
        this.executeRankedAbility(battle, {
          battleId: battle.id, sourceCardId: unit.id, sourcePlayerId: owner.userId, ability,
        });
      }
    }
    return result;
  }

  /**
   * Remove passive effects when a card leaves the board
   * This reverses any stat changes from passive abilities
   */
  private removePassiveEffects(
    battle: BattleState,
    card: Card,
    _playerId: string,
  ): void {
    const executor = this.getAbilityExecutor(battle.id);
    const buffManager = executor.getBuffManager();

    // Get all active effects on the card and remove them
    // (stat restoration is handled by clearing the effects array below)
    void buffManager;

    // Clear active effects from the card
    if (card.activeEffects) {
      card.activeEffects = [];
    }

    // Remove cooldowns for this card
    executor.getCooldownManager().removeCardCooldowns(card.id);
  }

  private async finishBattle(
    battle: BattleState,
    reason?: "opponent_disconnected",
    retryDelay = 1000,
  ) {
    try {
      await this.saveBattleResult(battle);
    } catch (err) {
      this.fastify.log.error(err);
      if (retryDelay === 1000) {
        this.broadcastToBattle(battle.id, {
          type: "error",
          code: "result_save_pending",
          message: "The battle has ended. Saving the result will be retried automatically.",
        });
      }
      setTimeout(
        () => void this.finishBattle(battle, reason, Math.min(retryDelay * 2, 30_000)),
        retryDelay,
      ).unref();
      return;
    }

    this.broadcastToBattle(battle.id, {
      type: "battle_end", battle, winnerId: battle.winnerId, reason,
    });
    this.finalizeBattle(battle.id);
  }

  private async saveBattleResult(battle: BattleState) {
    const duration =
      battle.endedAt && battle.startedAt
        ? Math.floor(
            (battle.endedAt.getTime() - battle.startedAt.getTime()) / 1000,
          )
        : 0;

    const winnerId = battle.winnerId || null;
    const endedAt = battle.endedAt || new Date();

    await db.transaction(async (tx) => {
      const [saved] = await tx
        .update(battles)
        .set({ winnerId, endedAt, durationSeconds: duration, battleData: battle })
        .where(and(eq(battles.id, battle.id), isNull(battles.endedAt)))
        .returning({ id: battles.id });
      // A retry after a successful commit must never increment the stats again.
      if (!saved || !winnerId) return;

      const loserId = battle.player1.userId === winnerId ? battle.player2.userId : battle.player1.userId;
      await tx
        .insert(userStats)
        .values({ userId: winnerId, wins: 1, totalBattles: 1, currentStreak: 1, bestStreak: 1 })
        .onConflictDoUpdate({
          target: userStats.userId,
          set: {
            wins: sql`${userStats.wins} + 1`,
            totalBattles: sql`${userStats.totalBattles} + 1`,
            currentStreak: sql`${userStats.currentStreak} + 1`,
            bestStreak: sql`GREATEST(${userStats.bestStreak}, ${userStats.currentStreak} + 1)`,
          },
        });

      await tx
        .insert(userStats)
        .values({ userId: loserId, losses: 1, totalBattles: 1 })
        .onConflictDoUpdate({
          target: userStats.userId,
          set: {
            losses: sql`${userStats.losses} + 1`,
            totalBattles: sql`${userStats.totalBattles} + 1`,
            currentStreak: 0,
          },
        });
    });
  }

  private async handleLeave(connection: PlayerConnection) {
    this.matchmaking.delete(connection.userId);

    if (connection.battleId) {
      const battle = this.battles.get(connection.battleId);
      if (battle && battle.status === BattleStatus.IN_PROGRESS) {
        await this.handleBattleAction(connection, {
          action: BattleAction.SURRENDER,
        });
      }
    }

    connection.socket.send(JSON.stringify({ type: "left", success: true }));
  }

  getConnectionCount(): number {
    return this.connections.size;
  }

  getActiveBattleCount(): number {
    return Array.from(this.battles.values()).filter(
      (b) => b.status === BattleStatus.IN_PROGRESS,
    ).length;
  }
}
