import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

let g;

beforeEach(() => {
    g = bootGame();
});

afterEach(() => {
    g.close();
});

function enemy(overrides = {}) {
    return {
        x: 100,
        y: 65,
        hp: 10,
        maxHP: 10,
        boss: false,
        lastShot: 0,
        ...overrides
    };
}

describe("spawnNormalEnemy", () => {
    it("spawns an enemy at the top of the arena with the wave hit points", () => {
        g.patchGame({ wave: 5 });

        g.call("spawnNormalEnemy");

        const [e] = g.state("enemies");
        expect(e.y).toBe(65);
        expect(e.hp).toBe(5);
        expect(e.maxHP).toBe(5);
        expect(e.boss).toBe(false);
        expect(e.x).toBeGreaterThanOrEqual(0);
        expect(e.x).toBeLessThanOrEqual(g.arena.width - 40);
    });

    it("counts already killed enemies against the wave quota", () => {
        g.setState("enemiesKilled", 9);

        g.call("spawnNormalEnemy");
        g.call("spawnNormalEnemy");

        expect(g.state("enemies")).toHaveLength(1);
    });
});

describe("spawnBoss", () => {
    it("does nothing outside a boss wave", () => {
        g.call("spawnBoss");

        expect(g.state("enemies")).toHaveLength(0);
    });

    it("spawns one centred boss with the scaled hit points", () => {
        g.patchGame({ wave: 20, bossesDefeated: 1 });

        g.call("spawnBoss");
        g.call("spawnBoss");

        const enemies = g.state("enemies");
        expect(enemies).toHaveLength(1);
        expect(enemies[0].boss).toBe(true);
        expect(enemies[0].hp).toBe(2000);
        expect(enemies[0].x).toBe(g.arena.width / 2 - 95);
    });
});

describe("removeEnemy", () => {
    it("removes the enemy at the given index", () => {
        g.setState("enemies", [enemy({ x: 1 }), enemy({ x: 2 })]);

        g.call("removeEnemy", 0);

        expect(g.state("enemies").map((e) => e.x)).toEqual([2]);
    });

    it("ignores out of range indexes", () => {
        g.setState("enemies", [enemy()]);

        g.call("removeEnemy", -1);
        g.call("removeEnemy", 5);

        expect(g.state("enemies")).toHaveLength(1);
    });
});

describe("killEnemy", () => {
    it("pays twice the enemy hit points and counts the kill", () => {
        g.patchGame({ cash: 0 });
        const target = enemy({ maxHP: 30 });
        g.setState("enemies", [target]);

        g.call("killEnemy", 0, g.state("enemies")[0]);

        expect(g.game.cash).toBe(60);
        expect(g.state("enemiesKilled")).toBe(1);
        expect(g.state("enemies")).toHaveLength(0);
    });

    it("applies the cash multiplier", () => {
        g.patchGame({ cash: 0, rebirths: 2 });
        g.setState("enemies", [enemy({ maxHP: 30 })]);

        g.call("killEnemy", 0, g.state("enemies")[0]);

        expect(g.game.cash).toBe(120);
    });

    it("pays a boss bounty of at least ten thousand and does not count as a kill", () => {
        g.patchGame({ cash: 0 });
        g.setState("enemies", [enemy({ boss: true, maxHP: 1000 })]);

        g.call("killEnemy", 0, g.state("enemies")[0]);

        expect(g.game.cash).toBe(10000);
        expect(g.game.bossesDefeated).toBe(1);
        expect(g.state("enemiesKilled")).toBe(0);
    });

    it("scales the boss bounty with the boss hit points", () => {
        g.patchGame({ cash: 0 });
        g.setState("enemies", [enemy({ boss: true, maxHP: 8000 })]);

        g.call("killEnemy", 0, g.state("enemies")[0]);

        expect(g.game.cash).toBe(40000);
    });
});

describe("enemyShoot", () => {
    it("fires a shell aimed at the player and records the shot time", () => {
        g.setState("playerX", 100);
        g.setState("playerY", 500);
        const e = enemy({ x: 80, y: 60 });
        g.setState("enemies", [e]);

        g.call("enemyShoot", g.state("enemies")[0], 5000);

        const shells = g.state("tankShells");
        expect(shells).toHaveLength(1);
        expect(shells[0].enemy).toBe(true);
        expect(shells[0].vy).toBeGreaterThan(0);
        expect(Math.hypot(shells[0].vx, shells[0].vy)).toBeCloseTo(1, 10);
        expect(g.state("enemies")[0].lastShot).toBe(5000);
    });

    it("respects the soldier reload interval", () => {
        g.setState("enemies", [enemy({ lastShot: 1000 })]);

        g.call("enemyShoot", g.state("enemies")[0], 1500);
        expect(g.state("tankShells")).toHaveLength(0);

        g.call("enemyShoot", g.state("enemies")[0], 1900);
        expect(g.state("tankShells")).toHaveLength(1);
    });

    it("lets a boss fire far more often", () => {
        g.setState("enemies", [enemy({ boss: true, lastShot: 1000 })]);

        g.call("enemyShoot", g.state("enemies")[0], 1150);

        expect(g.state("tankShells")).toHaveLength(1);
    });
});

describe("updateEnemies", () => {
    it("moves enemies down the arena at the wave speed", () => {
        g.patchGame({ wave: 1 });
        g.setState("enemies", [enemy({ y: 100 })]);

        g.call("updateEnemies", 1, 0);

        expect(g.state("enemies")[0].y).toBeCloseTo(189, 10);
    });

    it("halves enemy speed while the hack ability is active", () => {
        g.setState("enemies", [enemy({ y: 100 })]);
        g.setState("hackActive", true);

        g.call("updateEnemies", 1, 0);

        expect(g.state("enemies")[0].y).toBeCloseTo(144.5, 10);
    });

    it("does not move enemies while frozen", () => {
        g.setState("enemies", [enemy({ y: 100 })]);
        g.setState("freezeActive", true);

        g.call("updateEnemies", 1, 0);

        expect(g.state("enemies")[0].y).toBe(100);
    });

    it("keeps enemies inside the arena horizontally", () => {
        g.setState("enemies", [enemy({ x: 5000 })]);

        g.call("updateEnemies", 0.1, 0);

        expect(g.state("enemies")[0].x).toBe(g.arena.width - 40);
    });

    it("costs the player a life when an enemy reaches the bottom", () => {
        g.start();
        g.patchGame({ hp: 3 });
        g.setState("enemies", [enemy({ y: g.arena.height - 40 })]);

        g.call("updateEnemies", 1, 0);

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.game.hp).toBe(2);
    });

    it("costs the player a life when an enemy touches the player", () => {
        g.start();
        g.patchGame({ hp: 3 });
        g.setState("playerX", 200);
        g.setState("playerY", 300);
        g.setState("enemies", [enemy({ x: 190, y: 295 })]);

        g.call("updateEnemies", 0, 0);

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.game.hp).toBe(2);
    });
});
