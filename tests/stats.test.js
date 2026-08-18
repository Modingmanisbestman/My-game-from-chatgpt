import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

let g;

beforeEach(() => {
    g = bootGame();
});

afterEach(() => {
    g.close();
});

describe("maxHealth", () => {
    it("adds the health tree upgrade to the base of four", () => {
        expect(g.call("maxHealth")).toBe(4);

        g.patchGame({ baseHealthUpgrade: 3 });

        expect(g.call("maxHealth")).toBe(7);
    });
});

describe("multiplier", () => {
    it("defaults to one", () => {
        expect(g.call("multiplier")).toBe(1);
    });

    it("adds half per rebirth and a quarter per cash boost", () => {
        g.patchGame({ rebirths: 2, cashBoost: 4 });

        expect(g.call("multiplier")).toBe(1 + 1 + 1);
    });

    it("scales with the admin multiplier and doubles while 2x money is active", () => {
        g.patchGame({ adminMultiplier: 3, doubleMoney: true });

        expect(g.call("multiplier")).toBe(6);
    });
});

describe("damage", () => {
    it("counts each permanent damage level twice", () => {
        g.patchGame({ damage: 5, permDamage: 3 });

        expect(g.call("damage")).toBe(11);
    });
});

describe("fireRate", () => {
    it("adds ten percent per permanent fire rate level", () => {
        g.patchGame({ fireRate: 2, permFire: 5 });

        expect(g.call("fireRate")).toBeCloseTo(3, 10);
    });

    it("doubles while the speed ability is active", () => {
        g.patchGame({ fireRate: 4 });
        g.setState("speedAbilityActive", true);

        expect(g.call("fireRate")).toBe(8);
    });

    it("caps at the rifle limit", () => {
        g.patchGame({ fireRate: 999 });

        expect(g.call("fireRate")).toBe(50);
    });

    it("caps lower for the shotgun", () => {
        g.patchGame({ fireRate: 999, shotgun: true });

        expect(g.call("fireRate")).toBe(20);
    });
});

describe("hasAutoAim", () => {
    it("is true for either the toggled or the permanent upgrade", () => {
        expect(g.call("hasAutoAim")).toBe(false);

        g.patchGame({ autoAim: true });
        expect(g.call("hasAutoAim")).toBe(true);

        g.patchGame({ autoAim: false, permanentAutoAim: true });
        expect(g.call("hasAutoAim")).toBe(true);
    });
});

describe("timeLeft", () => {
    it("returns whole seconds remaining", () => {
        expect(g.call("timeLeft", g.clock.now + 4200)).toBe(5);
    });

    it("never returns a negative value", () => {
        expect(g.call("timeLeft", g.clock.now - 9000)).toBe(0);
    });
});
