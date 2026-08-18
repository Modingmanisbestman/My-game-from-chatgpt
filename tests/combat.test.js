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

describe("getTarget", () => {
    it("returns nothing when the arena is empty", () => {
        expect(g.call("getTarget")).toBe(null);
    });

    it("returns the enemy closest to the player", () => {
        g.setState("playerX", 100);
        g.setState("playerY", 400);
        g.setState("enemies", [
            enemy({ x: 100, y: 80 }),
            enemy({ x: 100, y: 300 })
        ]);

        expect(g.call("getTarget").y).toBe(300);
    });
});

describe("createBullet", () => {
    it("snapshots the current damage on the bullet", () => {
        g.patchGame({ damage: 4, permDamage: 1 });

        g.call("createBullet", 1, 2, 1, 0);

        const [b] = g.state("bullets");
        expect(b).toMatchObject({ x: 1, y: 2, vx: 1, vy: 0, damage: 6 });
        expect(b.shotgun).toBe(false);
        expect(b.target).toBe(null);
    });
});

describe("shoot", () => {
    it("does nothing while the game is not running", () => {
        g.setState("running", false);

        g.call("shoot");

        expect(g.state("bullets")).toHaveLength(0);
    });

    it("fires one rifle bullet per shooter", () => {
        g.patchGame({ shooters: 3 });

        g.call("shoot");

        expect(g.state("bullets")).toHaveLength(3);
    });

    it("aims rifle bullets upwards when the mouse is outside the arena", () => {
        g.call("shoot");

        const [b] = g.state("bullets");
        expect(b.vy).toBeLessThan(0);
        expect(b.vx).toBeCloseTo(0, 10);
    });

    it("homes rifle bullets on the auto aim target", () => {
        g.patchGame({ autoAim: true });
        g.setState("enemies", [enemy()]);

        g.call("shoot");

        expect(g.state("bullets")[0].target).toBe(g.state("enemies")[0]);
    });

    it("fires one pellet per spread level for each shooter", () => {
        g.patchGame({ shotgun: true, shotgunSpread: 5, shooters: 2 });

        g.call("shoot");

        expect(g.state("bullets")).toHaveLength(10);
    });

    it("caps the pellet count", () => {
        g.patchGame({ shotgun: true, shotgunSpread: 500 });

        g.call("shoot");

        expect(g.state("bullets")).toHaveLength(50);
    });

    it("never gives shotgun pellets a homing target", () => {
        g.patchGame({ shotgun: true, autoAim: true });
        g.setState("enemies", [enemy()]);

        g.call("shoot");

        for (const b of g.state("bullets")) {
            expect(b.target).toBe(null);
            expect(b.shotgun).toBe(true);
        }
    });

    it("spreads pellets symmetrically around the aim angle", () => {
        g.patchGame({ shotgun: true, shotgunSpread: 3 });

        g.call("shoot");

        const angles = g
            .state("bullets")
            .map((b) => Math.atan2(b.vy, b.vx));
        expect(angles[1] - angles[0]).toBeCloseTo(angles[2] - angles[1], 10);
    });
});

describe("updateBullets", () => {
    it("moves bullets by velocity, speed and delta time", () => {
        g.patchGame({ bulletSpeed: 200 });
        g.setState("bullets", [
            { x: 100, y: 300, vx: 1, vy: 0, damage: 1, shotgun: false, target: null }
        ]);

        g.call("updateBullets", 0.5);

        expect(g.state("bullets")[0].x).toBe(200);
    });

    it("caps the bullet speed", () => {
        g.patchGame({ bulletSpeed: 5000 });
        g.setState("bullets", [
            { x: 100, y: 300, vx: 1, vy: 0, damage: 1, shotgun: false, target: null }
        ]);

        g.call("updateBullets", 1);

        expect(g.state("bullets")[0].x).toBe(600);
    });

    it("damages an enemy on contact and removes the bullet", () => {
        g.setState("enemies", [enemy({ x: 100, y: 100, hp: 10, maxHP: 10 })]);
        g.setState("bullets", [
            {
                x: 120,
                y: 120,
                vx: 0,
                vy: 0,
                damage: 4,
                shotgun: false,
                target: null
            }
        ]);

        g.call("updateBullets", 0);

        expect(g.state("enemies")[0].hp).toBe(6);
        expect(g.state("bullets")).toHaveLength(0);
    });

    it("kills the enemy when the hit drops it to zero", () => {
        g.patchGame({ cash: 0 });
        g.setState("enemies", [enemy({ x: 100, y: 100, hp: 3, maxHP: 3 })]);
        g.setState("bullets", [
            {
                x: 120,
                y: 120,
                vx: 0,
                vy: 0,
                damage: 5,
                shotgun: false,
                target: null
            }
        ]);

        g.call("updateBullets", 0);

        expect(g.state("enemies")).toHaveLength(0);
        expect(g.state("enemiesKilled")).toBe(1);
        expect(g.game.cash).toBe(6);
    });

    it("drops bullets that leave the arena", () => {
        g.setState("bullets", [
            {
                x: 10,
                y: 300,
                vx: -1,
                vy: 0,
                damage: 1,
                shotgun: false,
                target: null
            }
        ]);

        g.call("updateBullets", 1);

        expect(g.state("bullets")).toHaveLength(0);
    });

    it("steers homing bullets towards their target", () => {
        g.patchGame({ autoAim: true, bulletSpeed: 1 });
        g.setState("enemies", [enemy({ x: 400, y: 100 })]);
        const target = g.state("enemies")[0];
        g.setState("bullets", [
            {
                x: 100,
                y: 300,
                vx: 0,
                vy: -1,
                damage: 1,
                shotgun: false,
                target
            }
        ]);

        g.call("updateBullets", 0);

        const b = g.state("bullets")[0];
        expect(b.vx).toBeGreaterThan(0);
        expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(1, 10);
    });

    it("leaves shotgun pellets flying straight", () => {
        g.patchGame({ autoAim: true, bulletSpeed: 1 });
        g.setState("enemies", [enemy({ x: 400, y: 100 })]);
        const target = g.state("enemies")[0];
        g.setState("bullets", [
            {
                x: 100,
                y: 300,
                vx: 0,
                vy: -1,
                damage: 1,
                shotgun: true,
                target
            }
        ]);

        g.call("updateBullets", 0);

        expect(g.state("bullets")[0].vx).toBe(0);
    });
});
