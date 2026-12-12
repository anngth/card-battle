import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { getCollection, register, startTestServer } from "./support/server.mjs";

test("compiled backend with PostgreSQL", { timeout: 45000 }, async (t) => {
  const { origin, request } = await startTestServer(t);

  await t.test("registers, grants starter cards, and authenticates a session", async () => {
    const health = await request("/health");
    assert.equal(health.status, "ok");
    const session = await register(request, "test_auth", "Wei");
    const collection = await getCollection(request, session);
    assert.ok(collection.length > 0);
    assert.ok(collection.every((card) => card.faction === "Wei" || card.faction === "Neutral"));

    const credentials = { email: session.user.email, password: "disposable-test-password" };
    const login = { method: "POST", body: credentials };
    await request("/api/v1/auth/register", {
      ...login,
      body: { ...credentials, username: "test_auth", faction: "Wei" },
      status: 400,
    });
    await request("/api/v1/auth/login", {
      ...login,
      body: { ...credentials, password: "intentionally-incorrect" },
      status: 401,
    });
    await request("/api/v1/users/profile", { status: 401 });

    const authenticated = await request("/api/v1/auth/login", login);
    assert.equal(authenticated.user.id, session.user.id);
    const { accessToken } = await request("/api/v1/auth/refresh", {
      method: "POST",
      body: { refreshToken: authenticated.refreshToken },
    });
    const { user } = await request("/api/v1/users/profile", { token: accessToken });
    assert.equal(user.id, session.user.id);
    assert.equal(user.totalBattles, 0);
  });

  await t.test("validates and persists the full deck lifecycle", async () => {
    const player = await register(request, "test_deck", "Shu");
    const token = player.accessToken;
    const body = await buildDeck(request, player);
    await request("/api/v1/decks", {
      method: "POST", token, body: { ...body, cards: body.cards.slice(1) }, status: 400,
    });
    const tooManyCopies = [...body.cards];
    tooManyCopies[2] = tooManyCopies[0];
    await request("/api/v1/decks", {
      method: "POST", token, body: { ...body, cards: tooManyCopies }, status: 400,
    });
    const { deck } = await request("/api/v1/decks", { method: "POST", body, token });
    const updated = { ...body, name: "Updated Deck", cards: [...body.cards].reverse() };
    const path = `/api/v1/decks/${deck.id}`;
    await request(path, {
      method: "PUT", token, body: { ...body, cards: tooManyCopies }, status: 400,
    });
    await request(path, { method: "PUT", body: updated, token });
    const { decks } = await request("/api/v1/decks", { token });
    assert.deepEqual(decks.map(({ id, name, cards }) => ({ id, name, cards })), [
      { id: deck.id, name: updated.name, cards: updated.cards },
    ]);
    await request(path, { method: "DELETE", token });
    await request(path, { token, status: 404 });
  });

  await t.test("matches two players, plays a turn, and records surrender and disconnect", async (battleTest) => {
    const first = await register(request, "test_battle_first", "Wei");
    const second = await register(request, "test_battle_second", "Wu");
    const deckIds = await Promise.all([first, second].map(async (player) => {
      const body = await buildDeck(request, player);
      const { deck } = await request("/api/v1/decks", { method: "POST", body, token: player.accessToken });
      return deck.id;
    }));

    const one = await connect(battleTest, origin, first);
    const two = await connect(battleTest, origin, second);
    const [startOne, startTwo] = await match(one, two, deckIds);
    assert.equal(startOne.battle.id, startTwo.battle.id);
    assert.equal(startOne.battle.player1.userId, first.user.id);
    assert.equal(startTwo.battle.player2.userId, second.user.id);
    assert.equal(startOne.battle.currentTurn, 1);
    assert.equal(startOne.battle.player1.handCount, 5);
    assert.equal(new Set(startOne.battle.player1.hand.map(({ id }) => id)).size, 5);
    assertHandVisibility(startOne.battle, first.user.id);
    assertHandVisibility(startTwo.battle, second.user.id);

    const card = startOne.battle.player1.hand.find(({ energyCost }) => energyCost === 1);
    assert.ok(card, "The first player should have a playable card");
    const play = await broadcast(one, two, "state_update", {
      type: "action", payload: { action: "play_card", cardId: card.id, position: 0 },
    });
    for (const { battle } of play) {
      assert.equal(battle.player1.board[0].id, card.id);
      assert.equal(battle.player1.energy, 0);
    }
    assertHandVisibility(play[0].battle, second.user.id);
    assertHandVisibility(play[1].battle, first.user.id);
    const turn = await broadcast(one, two, "state_update", {
      type: "action", payload: { action: "end_turn" },
    });
    assert.ok(turn.every(({ battle }) => battle.currentTurn === 2 && battle.turnNumber === 2));

    const ended = await broadcast(two, one, "battle_end", {
      type: "action", payload: { action: "surrender" },
    });
    assert.ok(ended.every(({ battle, winnerId }) => battle.status === "completed" && winnerId === first.user.id));
    assertHandVisibility(ended[0].battle, first.user.id);
    assertHandVisibility(ended[1].battle, second.user.id);
    await waitForStats(request, first, { wins: 1, losses: 0 });
    await waitForStats(request, second, { wins: 0, losses: 1 });

    const [rematch] = await match(one, two, deckIds);
    assert.notEqual(rematch.battle.id, startOne.battle.id);
    const abandoned = nextMessage(two, "battle_end");
    one.close();
    const result = await abandoned;
    assert.equal(result.battle.id, rematch.battle.id);
    assert.equal(result.battle.status, "abandoned");
    assert.equal(result.winnerId, second.user.id);
    assertHandVisibility(result.battle, second.user.id);
    await waitForStats(request, first, { wins: 1, losses: 1 });
    await waitForStats(request, second, { wins: 1, losses: 1 });

    for (const player of [first, second]) {
      const { battles } = await request("/api/v1/battles/history", { token: player.accessToken });
      const winners = Object.fromEntries(battles.map(({ id, winnerId }) => [id, winnerId]));
      assert.deepEqual(winners, {
        [startOne.battle.id]: first.user.id,
        [rematch.battle.id]: second.user.id,
      });
      const { battle } = await request(`/api/v1/battles/${rematch.battle.id}`, { token: player.accessToken });
      assertHandVisibility(battle.battleData, player.user.id);
    }
  });
});

test("ranked battle reliability", { timeout: 45000 }, async (t) => {
  const { origin, request, sql } = await startTestServer(t);

  await t.test("a lethal attack ends the battle and records one win and loss", async (battleTest) => {
    const [first, second] = await Promise.all([
      joinBattle(battleTest, origin, request, "test_combat_first"),
      joinBattle(battleTest, origin, request, "test_combat_second"),
    ]);
    const [start] = await match(first.socket, second.socket, [first.deckId, second.deckId]);
    const attacker = start.battle.player1.hand.find((card) =>
      card.energyCost === 1 && card.attack > 0 && card.abilities.length === 0
    );
    assert.ok(attacker);

    const play = { action: "play_card", cardId: attacker.id, position: 0 };
    await battleAction(first, second, "state_update", play);
    await battleAction(first, second, "state_update", { action: "end_turn" });
    await battleAction(second, first, "state_update", { action: "end_turn" });

    for (let health = start.battle.player2.health; health > 0;) {
      health = Math.max(0, health - attacker.attack);
      const event = health === 0 ? "battle_end" : "state_update";
      const results = await battleAction(first, second, event, {
        action: "attack", attackerId: attacker.id, targetId: second.user.id,
      });
      for (const result of results) {
        assert.equal(result.battle.player2.health, health);
        assert.equal(result.battle.id, start.battle.id);
        if (health === 0) {
          assert.equal(result.battle.status, "completed");
          assert.equal(result.winnerId, first.user.id);
        }
      }
      if (health > 0) {
        await battleAction(first, second, "state_update", { action: "end_turn" });
        await battleAction(second, first, "state_update", { action: "end_turn" });
      }
    }

    await assertSingleResult(request, start.battle.id, first, second);
  });

  await t.test("an in-flight cancellation lets the other two players match once", async (battleTest) => {
    const [first, second, cancelled] = await Promise.all([
      joinBattle(battleTest, origin, request, "test_queue_first"),
      joinBattle(battleTest, origin, request, "test_queue_second"),
      joinBattle(battleTest, origin, request, "test_queue_cancel"),
    ]);
    await requestQueue(first);

    let pairing;
    await sql.begin(async (tx) => {
      // Pause the first pairing at the insert while the third player queues.
      await tx`LOCK TABLE battles IN SHARE MODE`;
      cancelled.socket.send(JSON.stringify(queueMessage(cancelled)));
      await waitForBattleInsert(tx);
      const waiting = requestQueue(second);
      const left = nextMessage(cancelled.socket, "left");
      cancelled.socket.send(JSON.stringify({ type: "leave" }));
      assert.equal((await left).success, true);
      await waiting;
      pairing = Promise.all([
        nextMessage(first.socket, "battle_start"),
        nextMessage(second.socket, "battle_start"),
      ]);
    });

    const [one, two] = await pairing;
    assert.equal(one.battle.id, two.battle.id);
    assert.deepEqual(
      new Set([one.battle.player1.userId, one.battle.player2.userId]),
      new Set([first.user.id, second.user.id]),
    );

    await requestQueue(cancelled);
    const duplicate = nextMessage(first.socket, "error");
    first.socket.send(JSON.stringify(queueMessage(first)));
    assert.equal((await duplicate).code, "already_in_battle");

    const history = await request("/api/v1/battles/history", { token: cancelled.accessToken });
    assert.deepEqual(history.battles, []);
    await battleAction(second, first, "battle_end", { action: "surrender" });
    await assertSingleResult(request, one.battle.id, first, second);
  });

  await t.test("a failed result rolls back all writes and retries exactly once", async (battleTest) => {
    const [winner, loser] = await Promise.all([
      joinBattle(battleTest, origin, request, "test_retry_winner"),
      joinBattle(battleTest, origin, request, "test_retry_loser"),
    ]);
    const [start] = await match(winner.socket, loser.socket, [winner.deckId, loser.deckId]);
    await sql`
      CREATE FUNCTION test_reject_loss() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'test failure after updating the winner';
      END;
      $$
    `;
    battleTest.after(async () => {
      await sql`DROP FUNCTION test_reject_loss() CASCADE`;
    });
    await sql`
      CREATE TRIGGER test_reject_loss BEFORE UPDATE ON user_stats
      FOR EACH ROW WHEN (NEW.losses > OLD.losses) EXECUTE FUNCTION test_reject_loss()
    `;
    const notices = await battleAction(loser, winner, "error", { action: "surrender" });
    assert.ok(notices.every(({ code }) => code === "result_save_pending"));
    for (const player of [winner, loser]) {
      await waitForStats(request, player, { wins: 0, losses: 0 });
      const { battles } = await request("/api/v1/battles/history", { token: player.accessToken });
      assert.equal(battles.length, 1);
      assert.equal(battles[0].id, start.battle.id);
      assert.equal(battles[0].winnerId, null);
      assert.equal(battles[0].endedAt, null);
    }

    const saved = Promise.all([nextMessage(winner.socket, "battle_end"), nextMessage(loser.socket, "battle_end")]);
    await sql`DROP TRIGGER test_reject_loss ON user_stats`;
    assert.ok((await saved).every(({ winnerId }) => winnerId === winner.user.id));

    const repeated = nextMessage(loser.socket, "error");
    loser.socket.send(JSON.stringify({ type: "action", payload: { action: "surrender" } }));
    assert.equal((await repeated).code, "not_in_battle");
    await assertSingleResult(request, start.battle.id, winner, loser);
  });
});

async function joinBattle(t, origin, request, username) {
  const player = await register(request, username, "Wei");
  const body = await buildDeck(request, player);
  const { deck } = await request("/api/v1/decks", { method: "POST", body, token: player.accessToken });
  const socket = await connect(t, origin, player);
  return { ...player, deckId: deck.id, socket };
}

function battleAction(sender, peer, event, payload) {
  return broadcast(sender.socket, peer.socket, event, { type: "action", payload });
}

function queueMessage(player) {
  return { type: "queue", payload: { deckId: player.deckId } };
}

async function requestQueue(player) {
  const status = nextMessage(player.socket, "queue_status");
  player.socket.send(JSON.stringify(queueMessage(player)));
  assert.equal((await status).inQueue, true);
}

async function waitForBattleInsert(tx) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const [{ waiting }] = await tx`
      SELECT EXISTS (
        SELECT 1 FROM pg_locks
        WHERE database = (SELECT oid FROM pg_database WHERE datname = current_database())
          AND relation = 'battles'::regclass AND mode = 'RowExclusiveLock' AND NOT granted
      ) AS waiting
    `;
    if (waiting) return;
    await delay(20);
  }
  assert.fail("Expected the pairing to wait on the battle insert");
}

async function assertSingleResult(request, battleId, winner, loser) {
  await waitForStats(request, winner, { wins: 1, losses: 0 });
  await waitForStats(request, loser, { wins: 0, losses: 1 });
  for (const player of [winner, loser]) {
    const { battles } = await request("/api/v1/battles/history", { token: player.accessToken });
    assert.equal(battles.length, 1);
    assert.equal(battles[0].id, battleId);
    assert.equal(battles[0].winnerId, winner.user.id);
    assert.ok(battles[0].endedAt);
  }
}

async function buildDeck(request, player) {
  const collection = await getCollection(request, player);
  const cards = collection
    .filter(({ faction }) => faction === player.user.faction || faction === "Neutral")
    .sort((left, right) => left.energyCost - right.energyCost)
    .flatMap(({ id, quantity }) => Array(Math.min(quantity, 2)).fill(id))
    .slice(0, 20);
  assert.equal(cards.length, 20);
  return { name: "Test Deck", faction: player.user.faction, cards };
}

function assertHandVisibility(battle, viewerId) {
  const players = [battle.player1, battle.player2];
  const viewer = players.find(({ userId }) => userId === viewerId);
  const opponent = players.find(({ userId }) => userId !== viewerId);
  assert.equal(viewer.hand.length, viewer.handCount);
  assert.equal(Object.hasOwn(opponent, "hand"), false);
  assert.ok(Number.isInteger(opponent.handCount) && opponent.handCount >= 0);
}

async function connect(t, origin, player) {
  const socket = new globalThis.WebSocket(new URL("/ws/battle", origin.replace(/^http:/, "ws:")));
  t.after(() => socket.close());
  await once(socket, "open", { signal: AbortSignal.timeout(5000) });
  const authenticated = nextMessage(socket, "authenticated");
  socket.send(JSON.stringify({ type: "auth", token: player.accessToken }));
  assert.equal((await authenticated).userId, player.user.id);
  return socket;
}

async function match(first, second, [firstDeck, secondDeck]) {
  const queued = nextMessage(first, "queue_status");
  first.send(JSON.stringify({ type: "queue", payload: { deckId: firstDeck } }));
  assert.equal((await queued).inQueue, true);
  return broadcast(second, first, "battle_start", { type: "queue", payload: { deckId: secondDeck } });
}

function broadcast(sender, peer, event, message) {
  const responses = Promise.all([nextMessage(peer, event), nextMessage(sender, event)]);
  sender.send(JSON.stringify(message));
  return responses;
}

function nextMessage(socket, expected) {
  const scope = new AbortController();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error(`Timed out waiting for ${expected}`)), 5000);
    const finish = (error, data) => {
      clearTimeout(timer);
      scope.abort();
      if (error) reject(error);
      else resolve(data);
    };
    const options = { signal: scope.signal };
    socket.addEventListener("close", () => finish(new Error(`Socket closed before ${expected}`)), options);
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === expected) finish(null, message);
      else if (message.type === "error") finish(new Error(`Expected ${expected}, got ${message.code}`));
    }, options);
  });
}

async function waitForStats(request, player, expected) {
  let actual;
  for (let attempt = 0; attempt < 20; attempt++) {
    const { user } = await request("/api/v1/users/profile", { token: player.accessToken });
    actual = { wins: user.wins, losses: user.losses, totalBattles: user.totalBattles };
    if (actual.wins === expected.wins && actual.losses === expected.losses &&
        actual.totalBattles === expected.wins + expected.losses) return;
    await delay(100);
  }
  assert.deepEqual(actual, { ...expected, totalBattles: expected.wins + expected.losses });
}
