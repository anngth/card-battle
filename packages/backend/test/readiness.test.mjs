import assert from "node:assert/strict";
import { test } from "node:test";
import { getCollection, register, startTestServer } from "./support/server.mjs";

test("stock starter collections support playable decks", { timeout: 30000 }, async (t) => {
  const { request, restart, sql } = await startTestServer(t);

  for (const faction of ["Wei", "Shu", "Wu"]) {
    await t.test(`${faction} can build a legal deck`, async () => {
      const session = await register(request, `starter_${faction}`, faction);
      const collection = await getCollection(request, session);
      const maxDeckSize = collection
        .filter((card) => card.faction === faction || card.faction === "Neutral")
        .reduce((size, card) => size + Math.min(card.quantity, 2), 0);

      assert.ok(maxDeckSize >= 20, `${faction} can add only ${maxDeckSize} of the required 20 cards`);
    });
  }

  await t.test("backfills starter cards on existing accounts once", async () => {
    const session = await register(request, "starter_existing", "Shu");
    // Recreate the starter state of a database from before the Neutral cards.
    await sql`DELETE FROM user_cards WHERE card_id IN (SELECT id FROM cards WHERE faction = 'Neutral')`;
    await sql`DELETE FROM cards WHERE faction = 'Neutral'`;

    await restart();
    const collection = await getCollection(request, session);
    const neutral = collection.filter(({ faction }) => faction === "Neutral");
    assert.equal(neutral.length, 5);
    assert.ok(neutral.every(({ quantity }) => quantity === 2));

    await restart();
    assert.deepEqual(await getCollection(request, session), collection);
  });
});
