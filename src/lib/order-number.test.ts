import { test } from "node:test";
import assert from "node:assert/strict";
import { formatOrderNumber, pieceCode } from "./order-number";

test("uses the telling word of the piece name", () => {
  assert.equal(pieceCode("The Clilla Set, Black"), "CLILLA");
  assert.equal(pieceCode("The Crochet Denim Skirt, Blue"), "CROCHET");
  assert.equal(pieceCode("The Halter Tank, Burgundy"), "HALTER");
  assert.equal(pieceCode("The Mila Set"), "MILA");
  assert.equal(pieceCode("Payment test - not for sale"), "PAYMENT");
});

test("keeps codes short and letters only", () => {
  assert.equal(pieceCode("The Asymmetric Denim Skirt"), "ASYMMETR");
  assert.equal(pieceCode("2-in-1 Wrap"), "WRAP");
  assert.equal(pieceCode("The"), "ORDER");
  assert.equal(pieceCode(""), "ORDER");
});

test("pads the running number", () => {
  assert.equal(formatOrderNumber("The Clilla Set, Black", 7), "CHNW-CLILLA-0007");
  assert.equal(formatOrderNumber("The Gigi Pants", 12345), "CHNW-GIGI-12345");
});
