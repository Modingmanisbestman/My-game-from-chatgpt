import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

let g;

beforeEach(() => {
    g = bootGame();
    g.start();
});

afterEach(() => {
    g.close();
});

describe("damage upgrade", () => {
    it("is ignored when the player cannot afford it", () => {
        g.patchGame({ cash: 9 });

        g.click("damageBtn");

        expect(g.game.damage).toBe(1);
        expect(g.game.cash).toBe(9);
    });

    it("charges the level price and raises damage", () => {
        g.patchGame({ cash: 100 });

        g.click("damageBtn");

        expect(g.game.damage).toBe(2);
        expect(g.game.cash).toBe(90);
    });

    it("gets more expensive with each level", () => {
        g.patchGame({ cash: 1000 });

        g.click("damageBtn");
        g.click("damageBtn");

        expect(g.game.damage).toBe(3);
        expect(g.game.cash).toBe(1000 - 10 - 15);
    });
});

describe("shooter upgrade", () => {
    it("adds a shooter and multiplies the next price by ten", () => {
        g.patchGame({ cash: 5e12 });

        g.click("shooterBtn");

        expect(g.game.shooters).toBe(2);
        expect(g.game.cash).toBe(3e12);
        expect(g.game.shooterCost).toBe(2e13);
    });

    it("is ignored when the player cannot afford it", () => {
        g.patchGame({ cash: 1e12 });

        g.click("shooterBtn");

        expect(g.game.shooters).toBe(1);
    });
});

describe("shotgun purchase", () => {
    it("equips the shotgun and resets weapon stats", () => {
        g.patchGame({ cash: 2e8, fireRate: 30, shotgunSpreadLevel: 4 });

        g.click("shotgunBtn");

        expect(g.game.shotgun).toBe(true);
        expect(g.game.cash).toBe(1e8);
        expect(g.game.fireRate).toBe(1);
        expect(g.game.shotgunSpread).toBe(3);
        expect(g.game.shotgunSpreadLevel).toBe(0);
    });

    it("cannot be bought twice", () => {
        g.patchGame({ cash: 3e8, shotgun: true });

        g.click("shotgunBtn");

        expect(g.game.cash).toBe(3e8);
    });
});

describe("spread upgrade", () => {
    it("requires the shotgun", () => {
        g.patchGame({ cash: 1e6 });

        g.click("spreadBtn");

        expect(g.game.shotgunSpreadLevel).toBe(0);
        expect(g.game.cash).toBe(1e6);
    });

    it("adds two pellets per level", () => {
        g.patchGame({ cash: 1e6, shotgun: true });

        g.click("spreadBtn");

        expect(g.game.shotgunSpreadLevel).toBe(1);
        expect(g.game.shotgunSpread).toBe(5);
        expect(g.game.cash).toBe(1e6 - 100);
    });

    it("never exceeds the pellet cap", () => {
        g.patchGame({ cash: 1e9, shotgun: true, shotgunSpread: 50 });

        g.click("spreadBtn");

        expect(g.game.shotgunSpread).toBe(50);
    });
});

describe("rebirth", () => {
    it("is ignored below the rebirth cost", () => {
        g.patchGame({ cash: 999 });

        g.click("rebirthBtn");

        expect(g.game.rebirths).toBe(0);
        expect(g.game.cash).toBe(999);
    });

    it("resets weapon progress, spends all cash and grants rebirth points", () => {
        g.patchGame({
            cash: 5000,
            damage: 40,
            fireRate: 12,
            bulletSize: 40,
            bulletSpeed: 200,
            autoAim: true
        });

        g.click("rebirthBtn");

        expect(g.game.rebirths).toBe(1);
        expect(g.game.rp).toBe(5);
        expect(g.game.cash).toBe(0);
        expect(g.game.damage).toBe(1);
        expect(g.game.fireRate).toBe(1);
        expect(g.game.bulletSize).toBe(10);
        expect(g.game.bulletSpeed).toBe(500);
        expect(g.game.autoAim).toBe(false);
    });

    it("keeps permanent auto aim through a rebirth", () => {
        g.patchGame({ cash: 5000, permanentAutoAim: true });

        g.click("rebirthBtn");

        expect(g.call("hasAutoAim")).toBe(true);
    });

    it("resets the shotgun spread as well", () => {
        g.patchGame({
            cash: 5000,
            shotgun: true,
            shotgunSpread: 21,
            shotgunSpreadLevel: 9
        });

        g.click("rebirthBtn");

        expect(g.game.shotgunSpread).toBe(3);
        expect(g.game.shotgunSpreadLevel).toBe(0);
    });

    it("restarts the wave with a full arena reset", () => {
        g.patchGame({ cash: 5000 });
        g.call("spawnNormalEnemy");

        g.click("rebirthBtn");

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.state("running")).toBe(true);
    });

    it("costs ten times more for each rebirth", () => {
        g.patchGame({ cash: 5000, rebirths: 1 });

        g.click("rebirthBtn");

        expect(g.game.rebirths).toBe(1);
        expect(g.call("rebirthCost")).toBe(10000);
    });
});
