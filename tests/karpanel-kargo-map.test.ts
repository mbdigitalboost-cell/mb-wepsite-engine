import assert from "node:assert/strict";
import { test } from "node:test";
import { allowKargoTransition, mapKargoStatus, orderNoCandidates } from "../lib/sites/karpanel/kargo-map.ts";

/** [karpanel] Basit Kargo durum eşlemesi. */

test("mapKargoStatus: sözlük ve bilinmeyenler", () => {
  assert.equal(mapKargoStatus("DELIVERED"), "Teslim");
  assert.equal(mapKargoStatus("returning"), "İade");
  assert.equal(mapKargoStatus("RETURNED"), "İade");
  assert.equal(mapKargoStatus("OUT_FOR_DELIVERY"), "Kargoda");
  assert.equal(mapKargoStatus("NEW"), null);
  assert.equal(mapKargoStatus("NEEDS_SUPPORT"), null);
});

test("allowKargoTransition: İptal dokunulmaz, Teslim→İade serbest, Kargoda geriye düşmez", () => {
  assert.equal(allowKargoTransition("İptal", "Teslim"), false);
  assert.equal(allowKargoTransition("Hazırlanıyor", "Kargoda"), true);
  assert.equal(allowKargoTransition("Kargoda", "Teslim"), true);
  assert.equal(allowKargoTransition("Teslim", "Kargoda"), false);
  assert.equal(allowKargoTransition("Teslim", "İade"), true);
  assert.equal(allowKargoTransition("İade", "Teslim"), false);
  assert.equal(allowKargoTransition("Kargoda", "Kargoda"), false);
});

test("orderNoCandidates: # iki yönlü denenir", () => {
  assert.deepEqual(orderNoCandidates("#1001"), ["#1001", "1001"]);
  assert.deepEqual(orderNoCandidates("1001"), ["1001", "#1001"]);
  assert.deepEqual(orderNoCandidates(null), []);
});
