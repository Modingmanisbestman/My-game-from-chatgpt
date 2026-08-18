import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

let g;

beforeEach(() => {
    g = bootGame();
});

afterEach(() => {
    g.close();
});

describe("fmt", () => {
    it("formats non finite numbers as infinity", () => {
        expect(g.call("fmt", Infinity)).toBe("∞");
        expect(g.call("fmt", NaN)).toBe("∞");
    });

    it("abbreviates large numbers by magnitude", () => {
        expect(g.call("fmt", 1e15)).toBe("1.00Q");
        expect(g.call("fmt", 2.5e12)).toBe("2.50T");
        expect(g.call("fmt", 1.234e9)).toBe("1.23B");
        expect(g.call("fmt", 5e6)).toBe("5.00M");
        expect(g.call("fmt", 1500)).toBe("1.50K");
    });

    it("floors values below one thousand", () => {
        expect(g.call("fmt", 999.9)).toBe("999");
        expect(g.call("fmt", 0)).toBe("0");
    });
});

describe("cost", () => {
    it("scales the base cost by 1.5 per level and floors it", () => {
        expect(g.call("cost", 10, 0)).toBe(10);
        expect(g.call("cost", 10, 1)).toBe(15);
        expect(g.call("cost", 10, 2)).toBe(22);
        expect(g.call("cost", 100, 3)).toBe(337);
    });
});

describe("rebirthCost", () => {
    it("grows tenfold per rebirth", () => {
        expect(g.call("rebirthCost")).toBe(1000);

        g.patchGame({ rebirths: 3 });

        expect(g.call("rebirthCost")).toBe(1e6);
    });
});

describe("abilityCost", () => {
    it("follows the ability price multiplier", () => {
        expect(g.call("abilityCost")).toBe(1e6);

        g.patchGame({ abilityPriceMultiplier: 10 });

        expect(g.call("abilityCost")).toBe(1e7);
    });
});

describe("accuracyCost", () => {
    it("scales by 1.7 per accuracy level", () => {
        expect(g.call("accuracyCost")).toBe(250);

        g.patchGame({ autoAimAccuracyLevel: 2 });

        expect(g.call("accuracyCost")).toBe(722);
    });
});
