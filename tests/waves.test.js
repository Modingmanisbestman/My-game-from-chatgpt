import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootGame } from "./harness.js";

let g;

beforeEach(() => {
    g = bootGame();
});

afterEach(() => {
    g.close();
});

describe("enemyHP", () => {
    it("equals the wave number for the first ten waves", () => {
        expect(g.call("enemyHP")).toBe(1);

        g.patchGame({ wave: 7 });
        expect(g.call("enemyHP")).toBe(7);
    });

    it("doubles for every block of ten waves", () => {
        g.patchGame({ wave: 11 });
        expect(g.call("enemyHP")).toBe(22);

        g.patchGame({ wave: 21 });
        expect(g.call("enemyHP")).toBe(84);
    });
});

describe("enemiesPerWave", () => {
    it("grows by one every two waves plus the upgrade", () => {
        expect(g.call("enemiesPerWave")).toBe(10);

        g.patchGame({ wave: 9 });
        expect(g.call("enemiesPerWave")).toBe(14);

        g.patchGame({ enemyCountUpgrade: 6 });
        expect(g.call("enemiesPerWave")).toBe(20);
    });
});

describe("isBossWave", () => {
    it("is every tenth wave", () => {
        expect(g.call("isBossWave")).toBe(false);

        g.patchGame({ wave: 10 });
        expect(g.call("isBossWave")).toBe(true);

        g.patchGame({ wave: 30 });
        expect(g.call("isBossWave")).toBe(true);
    });
});

describe("bossHP", () => {
    it("doubles per boss defeated", () => {
        expect(g.call("bossHP")).toBe(1000);

        g.patchGame({ bossesDefeated: 4 });
        expect(g.call("bossHP")).toBe(16000);
    });
});

describe("spawnEnemies", () => {
    it("spawns one enemy once the spawn delay has elapsed", () => {
        g.call("spawnEnemies", 0.1);
        expect(g.state("enemies")).toHaveLength(0);

        g.call("spawnEnemies", 0.6);
        expect(g.state("enemies")).toHaveLength(1);
    });

    it("resets the spawn timer after each spawn", () => {
        g.call("spawnEnemies", 1);
        expect(g.state("enemySpawnTimer")).toBe(0);
    });

    it("stops spawning once the wave quota is reached", () => {
        g.setState("enemiesKilled", 10);

        g.call("spawnEnemies", 5);

        expect(g.state("enemies")).toHaveLength(0);
    });

    it("spawns a single boss on a boss wave", () => {
        g.patchGame({ wave: 10 });

        g.call("spawnEnemies", 5);
        g.call("spawnEnemies", 5);

        const enemies = g.state("enemies");
        expect(enemies).toHaveLength(1);
        expect(enemies[0].boss).toBe(true);
    });
});

describe("checkWave", () => {
    it("waits for the quota to be cleared", () => {
        g.setState("enemiesKilled", 9);

        g.call("checkWave");

        expect(g.game.wave).toBe(1);
    });

    it("advances the wave, resets the kill count and pays a bonus", () => {
        g.patchGame({ cash: 0 });
        g.setState("enemiesKilled", 10);

        g.call("checkWave");

        expect(g.game.wave).toBe(2);
        expect(g.state("enemiesKilled")).toBe(0);
        expect(g.game.cash).toBe(200);
    });

    it("does not advance while enemies are still alive", () => {
        g.call("spawnNormalEnemy");
        g.setState("enemiesKilled", 10);

        g.call("checkWave");

        expect(g.game.wave).toBe(1);
    });
});

describe("restartWave", () => {
    it("clears the arena, refills health and resumes the game", () => {
        g.patchGame({ baseHealthUpgrade: 2, hp: 1 });
        g.call("spawnNormalEnemy");
        g.setState("enemiesKilled", 4);
        g.setState("bullets", [{}]);
        g.setState("running", false);

        g.call("restartWave");

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.state("bullets")).toHaveLength(0);
        expect(g.state("enemiesKilled")).toBe(0);
        expect(g.state("running")).toBe(true);
        expect(g.game.hp).toBe(6);
    });
});
