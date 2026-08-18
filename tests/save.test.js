import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

const SAVE_KEY = "idleShooterV7";

let g;

afterEach(() => {
    g?.close();
});

function savedState() {
    return JSON.parse(g.window.localStorage.getItem(SAVE_KEY));
}

describe("saveGame", () => {
    it("writes the whole game state under the save key", () => {
        g = bootGame();
        g.patchGame({ cash: 1234, wave: 7, shotgun: true });

        g.call("saveGame");

        expect(savedState()).toMatchObject({
            cash: 1234,
            wave: 7,
            shotgun: true
        });
    });

    it("survives a failing storage backend", () => {
        g = bootGame();
        g.window.localStorage.setItem = () => {
            throw new Error("quota exceeded");
        };

        expect(() => g.call("saveGame")).not.toThrow();
    });
});

describe("loadGame", () => {
    it("restores saved progress on boot", () => {
        g = bootGame({
            save: JSON.stringify({ cash: 500, wave: 12, rebirths: 2 })
        });

        expect(g.game.cash).toBe(500);
        expect(g.game.wave).toBe(12);
        expect(g.game.rebirths).toBe(2);
    });

    it("keeps defaults for fields missing from the save", () => {
        g = bootGame({ save: JSON.stringify({ cash: 500 }) });

        expect(g.game.wave).toBe(1);
        expect(g.game.bulletSize).toBe(10);
    });

    it("clamps a tampered rifle fire rate to the cap", () => {
        g = bootGame({ save: JSON.stringify({ fireRate: 9999 }) });

        expect(g.game.fireRate).toBe(50);
    });

    it("clamps the fire rate to the shotgun cap", () => {
        g = bootGame({
            save: JSON.stringify({ fireRate: 9999, shotgun: true })
        });

        expect(g.game.fireRate).toBe(20);
    });

    it("raises a zeroed fire rate to the minimum", () => {
        g = bootGame({ save: JSON.stringify({ fireRate: 0 }) });

        expect(g.game.fireRate).toBe(0.1);
    });

    it("clamps bullet speed into range", () => {
        g = bootGame({ save: JSON.stringify({ bulletSpeed: 1e9 }) });
        expect(g.game.bulletSpeed).toBe(500);
        g.close();

        g = bootGame({ save: JSON.stringify({ bulletSpeed: 0 }) });
        expect(g.game.bulletSpeed).toBe(1);
    });

    it("clamps the shotgun spread into range", () => {
        g = bootGame({ save: JSON.stringify({ shotgunSpread: 1 }) });
        expect(g.game.shotgunSpread).toBe(3);
        g.close();

        g = bootGame({ save: JSON.stringify({ shotgunSpread: 9999 }) });
        expect(g.game.shotgunSpread).toBe(50);
    });

    it("falls back to defaults for a corrupt save", () => {
        g = bootGame({ save: "{not json" });

        expect(g.game.cash).toBe(0);
        expect(g.game.wave).toBe(1);
    });

    it("caps restored health at the maximum health on boot", () => {
        g = bootGame({
            save: JSON.stringify({ hp: 99, baseHealthUpgrade: 1 })
        });

        expect(g.game.maxHP).toBe(5);
        expect(g.game.hp).toBe(5);
    });
});

describe("resetGame", () => {
    it("keeps the save when the confirmation is declined", () => {
        g = bootGame({ save: JSON.stringify({ cash: 42 }) });
        g.window.confirm = () => false;

        g.call("resetGame");

        expect(g.window.localStorage.getItem(SAVE_KEY)).not.toBe(null);
    });

    it("clears the save when confirmed", () => {
        g = bootGame({ save: JSON.stringify({ cash: 42 }) });
        g.window.confirm = () => true;

        g.call("resetGame");

        expect(g.window.localStorage.getItem(SAVE_KEY)).toBe(null);
        expect(g.reloadCount).toBe(1);
    });
});
