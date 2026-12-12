import { FastifyInstance } from "fastify";
import { WebSocket } from "@fastify/websocket";
import type {
  BattleState,
  BattleActionPayload,
  Card,
  AbilityContext,
  AbilityDefinition,
  AbilityResult,
} from "@tk/shared";
import {
  BattleStatus,
  BattleType,
  BattleAction,
  AbilityTrigger,
} from "@tk/shared";
import { db } from "../db/init";
import { users, decks, battles, userStats, cards } from "../db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { config } from "../config";
import { AbilityExecutor } from "./AbilityExecutor";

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
}

export class BattleManager {
  private connections: Map<string, PlayerConnection> = new Map();
  private battles: Map<string, BattleState> = new Map();
  private waitingQueue: Map<string, QueueEntry> = new Map();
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
                const queued = this.waitingQueue.get(user.userId);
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
            this.handleDisconnect(playerConnection);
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

  private handleDisconnect(closed: PlayerConnection) {
    const userId = closed.userId;
    const connection = this.connections.get(userId);
    // Ignore close events of sockets that were already replaced by a reconnect.
    if (!connection || connection !== closed) return;

    this.fastify.log.info(`Player ${connection.username} disconnected`);
    this.waitingQueue.delete(userId);

    if (connection.battleId) {
      const battle = this.battles.get(connection.battleId);
      if (battle && battle.status === BattleStatus.IN_PROGRESS) {
        const winnerId =
          battle.player1.userId === userId
            ? battle.player2.userId
            : battle.player1.userId;

        battle.status = BattleStatus.ABANDONED;
        battle.winnerId = winnerId;
        battle.endedAt = new Date();

        const opponentConn = this.connections.get(winnerId);
        if (opponentConn && opponentConn.socket.readyState === 1) {
          opponentConn.socket.send(
            JSON.stringify({
              type: "battle_end",
              battle,
              winnerId,
              reason: "opponent_disconnected",
            }),
          );
        }
      }
      // Persist the result (the leaver loses), then release memory.
      if (battle && battle.status === BattleStatus.ABANDONED) {
        this.saveBattleResult(battle).catch((err) =>
          this.fastify.log.error(err),
        );
      }
      this.finalizeBattle(connection.battleId);
    }

    this.connections.delete(userId);
  }

  private async handleMessage(
    connection: PlayerConnection,
    data: { type: string; payload?: unknown },
  ) {
    const { type, payload } = data;

    switch (type) {
      case "queue":
        await this.handleQueue(
          connection,
          payload as { userId: string; deckId: string },
        );
        break;
      case "action":
        await this.handleBattleAction(
          connection,
          payload as BattleActionPayload,
        );
        break;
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
    payload: { userId: string; deckId: string },
  ) {
    // Only allow queueing with a deck owned by the authenticated user.
    const deckId = typeof payload?.deckId === "string" ? payload.deckId : "";
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        deckId,
      );
    const [ownedDeck] = isUuid
      ? await db
          .select({ id: decks.id })
          .from(decks)
          .where(and(eq(decks.id, deckId), eq(decks.userId, connection.userId)))
      : [];
    if (!ownedDeck) {
      connection.socket.send(
        JSON.stringify({
          type: "error",
          code: "invalid_deck",
          message: "Deck not found",
        }),
      );
      return;
    }

    // Drop queue entries whose socket is gone, so we never pair with a ghost.
    for (const [id, entry] of this.waitingQueue) {
      if (
        entry.connection.socket.readyState !== 1 ||
        this.connections.get(id) !== entry.connection
      ) {
        this.waitingQueue.delete(id);
      }
    }
    const waitingEntry = Array.from(this.waitingQueue.values())[0];

    if (waitingEntry && waitingEntry.userId !== connection.userId) {
      const battleId = crypto.randomUUID();
      // Claim the waiting entry synchronously so two concurrent queuers
      // cannot both pair with it.
      this.waitingQueue.delete(waitingEntry.userId);
      let battle: BattleState;
      try {
        battle = await this.createBattle(
          battleId,
          waitingEntry.userId,
          connection.userId,
          waitingEntry.deckId,
          deckId,
        );
      } catch (err) {
        this.fastify.log.error(err);
        const msg = JSON.stringify({
          type: "error",
          code: "matchmaking_failed",
          message: "Could not start the battle, please queue again",
        });
        for (const c of [waitingEntry.connection, connection]) {
          if (c.socket.readyState === 1) c.socket.send(msg);
        }
        return;
      }

      this.battles.set(battleId, battle);

      waitingEntry.connection.battleId = battleId;
      connection.battleId = battleId;

      this.broadcastToBattle(battleId, { type: "battle_start", battle });
    } else {
      this.waitingQueue.set(connection.userId, {
        userId: connection.userId,
        deckId,
        connection,
      });

      connection.socket.send(
        JSON.stringify({
          type: "queue_status",
          inQueue: true,
          position: this.waitingQueue.size,
        }),
      );
    }
  }

  private async createBattle(
    id: string,
    player1Id: string,
    player2Id: string,
    deck1Id: string,
    deck2Id: string,
  ): Promise<BattleState> {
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

    const player1Hand = await this.loadInitialHand(deck1Id);
    const player2Hand = await this.loadInitialHand(deck2Id);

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
        hand: player1Hand,
        board: [],
        graveyard: [],
      },
      player2: {
        userId: player2Id,
        username: player2Username,
        deckId: deck2Id,
        health: config.game.initialHealth,
        energy: 0,
        hand: player2Hand,
        board: [],
        graveyard: [],
      },
      currentTurn: 1,
      turnNumber: 1,
      turnTimer: config.game.turnTimeSeconds,
      createdAt: new Date(),
      startedAt: new Date(),
    };

    // Save battle to database
    await db.insert(battles).values({
      id,
      type: battle.type,
      player1Id,
      player2Id,
      player1DeckId: deck1Id,
      player2DeckId: deck2Id,
      startedAt: new Date(),
    });

    return battle;
  }

  private async loadInitialHand(deckId: string): Promise<Card[]> {
    try {
      const [deck] = await db
        .select({ cards: decks.cards })
        .from(decks)
        .where(eq(decks.id, deckId));
      if (!deck) return [];

      const cardIds = deck.cards as string[];
      if (!cardIds || cardIds.length === 0) return [];

      const handCardIds = cardIds.slice(0, 5);
      const handCards = await db
        .select()
        .from(cards)
        .where(inArray(cards.id, handCardIds));

      return handCards.map((card) => ({
        id: card.id,
        name: card.name,
        type: card.type as Card["type"],
        faction: card.faction as Card["faction"],
        rarity: card.rarity as Card["rarity"],
        energyCost: card.energyCost,
        attack: card.attack,
        defense: card.defense,
        health: card.health,
        morale: card.morale,
        abilities: (card.abilities as Card["abilities"]) || [],
        imageUrl: card.imageUrl || undefined,
        flavorText: card.flavorText || undefined,
        era: card.era as Card["era"],
      }));
    } catch {
      return [];
    }
  }

  private broadcastToBattle(battleId: string, message: object) {
    const battle = this.battles.get(battleId);
    if (!battle) return;

    const messageStr = JSON.stringify(message);
    const player1Conn = this.connections.get(battle.player1.userId);
    const player2Conn = this.connections.get(battle.player2.userId);

    for (const conn of [player1Conn, player2Conn]) {
      if (conn && conn.socket.readyState === 1) conn.socket.send(messageStr);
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
          code: "invalid_action",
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
      this.broadcastToBattle(battleId, {
        type: "battle_end",
        battle,
        winnerId: battle.winnerId,
      });
      try {
        await this.saveBattleResult(battle);
      } finally {
        this.finalizeBattle(battleId);
      }
    } else {
      this.broadcastToBattle(battleId, { type: "state_update", battle });
    }
  }

  private processAction(
    battle: BattleState,
    userId: string,
    payload: BattleActionPayload,
  ): { success: boolean; error?: string; abilityResults?: AbilityResult[] } {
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
          return { success: false, error: "Not enough energy" };
        if (currentPlayer.board.length >= config.game.maxBoardSize)
          return { success: false, error: "Board is full" };

        currentPlayer.energy -= card.energyCost;
        currentPlayer.hand.splice(cardIndex, 1);
        currentPlayer.board.push(card);

        // Apply PASSIVE abilities when card enters board
        const passiveAbilities = this.getCardAbilities(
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
          const result = executor.execute(battle, context);
          abilityResults.push(result);
        }

        // Execute ON_PLAY abilities
        const onPlayAbilities = this.getCardAbilities(
          card,
          AbilityTrigger.ON_PLAY,
        );
        for (const ability of onPlayAbilities) {
          const context: AbilityContext = {
            battleId: battle.id,
            sourceCardId: card.id,
            sourcePlayerId: userId,
            ability,
            // ON_PLAY abilities typically don't need target selection
            // Target is determined by ability.target type
          };
          const result = executor.execute(battle, context);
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

        // Execute ON_ATTACK abilities before damage calculation
        const onAttackAbilities = this.getCardAbilities(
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
          const result = executor.execute(battle, context);
          abilityResults.push(result);
        }

        const target = opponent.board.find((c) => c?.id === payload.targetId);
        if (!target) {
          opponent.health -= attacker.attack;
          if (opponent.health <= 0) {
            battle.status = BattleStatus.COMPLETED;
            battle.winnerId = userId;
            battle.endedAt = new Date();
            this.cleanupBattle(battle.id);
          }
        } else {
          target.health -= attacker.attack;
          attacker.health -= target.attack;

          // Handle target death with ON_DEATH abilities
          if (target.health <= 0) {
            const onDeathAbilities = this.getCardAbilities(
              target,
              AbilityTrigger.ON_DEATH,
            );
            for (const ability of onDeathAbilities) {
              const context: AbilityContext = {
                battleId: battle.id,
                sourceCardId: target.id,
                sourcePlayerId: opponent.userId,
                ability,
              };
              const result = executor.execute(battle, context);
              abilityResults.push(result);
            }
            // Remove passive effects before moving to graveyard
            this.removePassiveEffects(battle, target, opponent.userId);
            const targetIndex = opponent.board.indexOf(target);
            opponent.board.splice(targetIndex, 1);
            opponent.graveyard.push(target);
          }

          // Handle attacker death with ON_DEATH abilities
          if (attacker.health <= 0) {
            const onDeathAbilities = this.getCardAbilities(
              attacker,
              AbilityTrigger.ON_DEATH,
            );
            for (const ability of onDeathAbilities) {
              const context: AbilityContext = {
                battleId: battle.id,
                sourceCardId: attacker.id,
                sourcePlayerId: userId,
                ability,
              };
              const result = executor.execute(battle, context);
              abilityResults.push(result);
            }
            // Remove passive effects before moving to graveyard
            this.removePassiveEffects(battle, attacker, userId);
            const attackerIndex = currentPlayer.board.indexOf(attacker);
            currentPlayer.board.splice(attackerIndex, 1);
            currentPlayer.graveyard.push(attacker);
          }
        }
        return { success: true, abilityResults };
      }

      case BattleAction.END_TURN: {
        // Process ON_TURN_END abilities for current player
        for (const card of currentPlayer.board) {
          const onTurnEndAbilities = this.getCardAbilities(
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
            const result = executor.execute(battle, context);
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
        nextPlayer.energy = Math.min(
          config.game.maxEnergy,
          Math.floor(battle.turnNumber / 2) + 1,
        );

        // Process ON_TURN_START abilities for next player
        for (const card of nextPlayer.board) {
          const onTurnStartAbilities = this.getCardAbilities(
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
            const result = executor.execute(battle, context);
            abilityResults.push(result);
          }
        }

        return { success: true, abilityResults };
      }

      case BattleAction.USE_ABILITY: {
        // Find the card with the ability
        const card = currentPlayer.board.find((c) => c?.id === payload.cardId);
        if (!card) {
          return { success: false, error: "Card not found on board" };
        }

        // Find the specific ability
        const ability = this.getAbilityById(card, payload.abilityId);
        if (!ability) {
          return { success: false, error: "Ability not found on card" };
        }

        // Check if ability is on cooldown
        const cooldownManager = executor.getCooldownManager();
        if (cooldownManager.isOnCooldown(card.id, ability.id)) {
          const remaining = cooldownManager.getRemainingCooldown(
            card.id,
            ability.id,
          );
          return {
            success: false,
            error: `Ability on cooldown (${remaining} turns remaining)`,
          };
        }

        // Create ability context
        const context: AbilityContext = {
          battleId: battle.id,
          sourceCardId: card.id,
          sourcePlayerId: userId,
          ability,
          selectedTargetId: payload.targetId,
        };

        // Execute the ability
        const result = executor.execute(battle, context);
        abilityResults.push(result);

        if (!result.success) {
          return { success: false, error: result.error };
        }

        // Broadcast ability result
        return { success: true, abilityResults };
      }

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

  /**
   * Get abilities from a card that match the specified trigger
   */
  private getCardAbilities(
    card: Card,
    trigger: AbilityTrigger,
  ): AbilityDefinition[] {
    if (!card.abilities || card.abilities.length === 0) {
      return [];
    }

    // Card abilities are stored as strings or objects
    // Parse them into AbilityDefinition objects
    const abilities: AbilityDefinition[] = [];
    for (const ability of card.abilities) {
      if (typeof ability === "object" && ability !== null) {
        const abilityDef = ability as AbilityDefinition;
        if (abilityDef.trigger === trigger) {
          abilities.push(abilityDef);
        }
      }
    }
    return abilities;
  }

  /**
   * Get a specific ability from a card by ID
   */
  private getAbilityById(
    card: Card,
    abilityId: string,
  ): AbilityDefinition | null {
    if (!card.abilities || card.abilities.length === 0) {
      return null;
    }

    for (const ability of card.abilities) {
      if (typeof ability === "object" && ability !== null) {
        const abilityDef = ability as AbilityDefinition;
        if (abilityDef.id === abilityId) {
          return abilityDef;
        }
      }
    }
    return null;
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
    if ((card as any).activeEffects) {
      (card as any).activeEffects = [];
    }

    // Remove cooldowns for this card
    executor.getCooldownManager().removeCardCooldowns(card.id);
  }

  private async saveBattleResult(battle: BattleState) {
    const loserId =
      battle.player1.userId === battle.winnerId
        ? battle.player2.userId
        : battle.player1.userId;

    const duration =
      battle.endedAt && battle.startedAt
        ? Math.floor(
            (battle.endedAt.getTime() - battle.startedAt.getTime()) / 1000,
          )
        : 0;

    const winnerId = battle.winnerId || null;
    const endedAt = battle.endedAt || new Date();

    await db
      .update(battles)
      .set({
        winnerId,
        endedAt,
        durationSeconds: duration,
        battleData: battle,
      })
      .where(eq(battles.id, battle.id));

    if (battle.winnerId) {
      await db
        .update(userStats)
        .set({
          wins: sql`${userStats.wins} + 1`,
          totalBattles: sql`${userStats.totalBattles} + 1`,
          currentStreak: sql`${userStats.currentStreak} + 1`,
          bestStreak: sql`GREATEST(${userStats.bestStreak}, ${userStats.currentStreak} + 1)`,
        })
        .where(eq(userStats.userId, battle.winnerId));

      await db
        .update(userStats)
        .set({
          losses: sql`${userStats.losses} + 1`,
          totalBattles: sql`${userStats.totalBattles} + 1`,
          currentStreak: 0,
        })
        .where(eq(userStats.userId, loserId));
    }
  }

  private async handleLeave(connection: PlayerConnection) {
    this.waitingQueue.delete(connection.userId);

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
