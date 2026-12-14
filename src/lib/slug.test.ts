import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify } from "./slug";

test("product names become clean web addresses", () => {
  assert.equal(slugify("The Crochet Denim Skirt, Black"), "the-crochet-denim-skirt-black");
  assert.equal(slugify("Payment test - not for sale"), "payment-test-not-for-sale");
  assert.equal(slugify("  Gigi's Pants  "), "gigi-s-pants");
  assert.equal(slugify("Café Set"), "cafe-set");
});
