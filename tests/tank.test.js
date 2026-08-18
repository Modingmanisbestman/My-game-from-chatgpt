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

describe("tankPosition", () => {
    it("trails the player and stays inside the arena", () => {
        g.setState("playerX", 400);
        expect(g.call("tankPosition")).toEqual({
            x: 300,
            y: g.arena.height - 190
        });

        g.setState("playerX", 0);
        expect(g.call("tankPosition").x).toBe(100);

        g.setState("playerX", g.arena.width);
        expect(g.call("tankPosition").x).toBe(g.arena.width - 100);
    });
});

describe("tankAngle", () => {
    it("points straight up without a target", () => {
        expect(g.call("tankAngle")).toBeCloseTo(-Math.PI / 2, 10);
    });

    it("aims at the closest enemy", () => {
        g.setState("playerX", 400);
        g.setState("enemies", [enemy({ x: 500, y: 100 })]);

        const p = g.call("tankPosition");
        expect(g.call("tankAngle")).toBeCloseTo(
            Math.atan2(120 - p.y, 520 - p.x),
            10
        );
    });
});

describe("updateTank", () => {
    it("does nothing until the tank is bought", () => {
        g.setState("enemies", [enemy()]);

        g.call("updateTank", 100000);

        expect(g.state("tankShells")).toHaveLength(0);
    });

    it("needs a target", () => {
        g.patchGame({ tank: true });

        g.call("updateTank", 100000);

        expect(g.state("tankShells")).toHaveLength(0);
    });

    it("fires an explosive shell carrying thirty times the bullet damage", () => {
        g.patchGame({ tank: true, damage: 2 });
        g.setState("enemies", [enemy()]);

        g.call("updateTank", 100000);

        const shells = g.state("tankShells");
        expect(shells).toHaveLength(1);
        expect(shells[0].tank).toBe(true);
        expect(shells[0].damage).toBe(60);
    });

    it("reloads for 1.8 seconds between shots", () => {
        g.patchGame({ tank: true });
        g.setState("enemies", [enemy()]);

        g.call("updateTank", 100000);
        g.call("updateTank", 101000);
        expect(g.state("tankShells")).toHaveLength(1);

        g.call("updateTank", 102000);
        expect(g.state("tankShells")).toHaveLength(2);
    });
});

describe("updateShells", () => {
    it("moves tank shells faster than enemy shells", () => {
        g.setState("tankShells", [
            { x: 100, y: 300, vx: 1, vy: 0, tank: true, damage: 1 },
            { x: 100, y: 300, vx: 1, vy: 0, enemy: true }
        ]);

        g.call("updateShells", 0.1);

        const [tankShell, enemyShell] = g.state("tankShells");
        expect(tankShell.x).toBe(165);
        expect(enemyShell.x).toBe(126);
    });

    it("explodes on the enemy it hits and damages everything in the blast", () => {
        g.setState("enemies", [
            enemy({ x: 200, y: 200, hp: 100, maxHP: 100 }),
            enemy({ x: 250, y: 200, hp: 100, maxHP: 100 }),
            enemy({ x: 600, y: 200, hp: 100, maxHP: 100 })
        ]);
        g.setState("tankShells", [
            { x: 220, y: 220, vx: 0, vy: 0, tank: true, damage: 30 }
        ]);

        g.call("updateShells", 0);

        const enemies = g.state("enemies");
        expect(g.state("tankShells")).toHaveLength(0);
        expect(g.state("explosions")).toHaveLength(1);
        expect(enemies[0].hp).toBe(70);
        expect(enemies[1].hp).toBe(70);
        expect(enemies[2].hp).toBe(100);
    });

    it("kills enemies destroyed by the blast", () => {
        g.setState("enemies", [enemy({ x: 200, y: 200, hp: 10, maxHP: 10 })]);
        g.setState("tankShells", [
            { x: 220, y: 220, vx: 0, vy: 0, tank: true, damage: 30 }
        ]);

        g.call("updateShells", 0);

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.state("enemiesKilled")).toBe(1);
    });

    it("costs a life when an enemy shell reaches the player", () => {
        g.patchGame({ hp: 3 });
        g.setState("playerX", 300);
        g.setState("playerY", 300);
        g.setState("tankShells", [
            { x: 310, y: 305, vx: 0, vy: 0, enemy: true }
        ]);

        g.call("updateShells", 0);

        expect(g.game.hp).toBe(2);
        expect(g.state("tankShells")).toHaveLength(0);
    });

    it("drops shells that leave the arena", () => {
        g.setState("tankShells", [
            { x: 10, y: 300, vx: -1, vy: 0, tank: true, damage: 1 }
        ]);

        g.call("updateShells", 1);

        expect(g.state("tankShells")).toHaveLength(0);
    });
});

describe("explosions", () => {
    it("are created with a short life", () => {
        g.call("createExplosion", 10, 20, 50);

        expect(g.state("explosions")[0]).toEqual({
            x: 10,
            y: 20,
            radius: 50,
            life: 0.35,
            maxLife: 0.35
        });
    });

    it("fade out and are removed when their life runs out", () => {
        g.call("createExplosion", 10, 20, 50);

        g.call("updateExplosions", 0.2);
        expect(g.state("explosions")[0].life).toBeCloseTo(0.15, 10);

        g.call("updateExplosions", 0.2);
        expect(g.state("explosions")).toHaveLength(0);
    });
});
