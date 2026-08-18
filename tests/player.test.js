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

describe("positionPlayer", () => {
    it("centres the player horizontally", () => {
        expect(g.state("playerX")).toBe(g.arena.width / 2);
    });
});

describe("updatePlayer", () => {
    it("stands still while the game is not running", () => {
        g.setState("running", false);
        g.run("keys.d=true");

        g.call("updatePlayer", 1);

        expect(g.state("playerX")).toBe(g.arena.width / 2);
    });

    it("moves with wasd and arrow keys", () => {
        g.setState("playerX", 300);
        g.setState("playerY", 300);
        g.run("keys.d=true; keys.arrowup=true");

        g.call("updatePlayer", 0.1);

        expect(g.state("playerX")).toBeCloseTo(333, 10);
        expect(g.state("playerY")).toBeCloseTo(267, 10);
    });

    it("clamps the player inside the arena", () => {
        g.setState("playerX", 0);
        g.setState("playerY", 0);
        g.run("keys.a=true; keys.w=true");

        g.call("updatePlayer", 1);

        expect(g.state("playerX")).toBe(25);
        expect(g.state("playerY")).toBe(70);

        g.run("keys.a=false; keys.w=false; keys.d=true; keys.s=true");

        g.call("updatePlayer", 10);

        expect(g.state("playerX")).toBe(g.arena.width - 25);
        expect(g.state("playerY")).toBe(g.arena.height - 35);
    });
});

describe("currentGunAngle", () => {
    it("points straight up when the mouse is outside and auto aim is off", () => {
        expect(g.call("currentGunAngle")).toBeCloseTo(-Math.PI / 2, 10);
    });

    it("follows the mouse when it is inside the arena", () => {
        g.setState("playerX", 100);
        g.setState("playerY", 100);
        g.setState("mouseInside", true);
        g.setState("mouseX", 200);
        g.setState("mouseY", 200);

        expect(g.call("currentGunAngle")).toBeCloseTo(Math.PI / 4, 10);
    });

    it("tracks the auto aim target even with the mouse outside", () => {
        g.patchGame({ autoAim: true });
        g.setState("playerX", 100);
        g.setState("playerY", 400);
        g.setState("enemies", [
            { x: 80, y: 100, hp: 1, maxHP: 1, boss: false, lastShot: 0 }
        ]);

        expect(g.call("currentGunAngle")).toBeCloseTo(
            Math.atan2(120 - 400, 100 - 100),
            10
        );
    });
});

describe("barrelPosition", () => {
    it("sits a fixed distance ahead of the player along the aim angle", () => {
        g.setState("playerX", 300);
        g.setState("playerY", 300);

        const rifle = g.call("barrelPosition");
        expect(rifle.angle).toBeCloseTo(-Math.PI / 2, 10);
        expect(rifle.y).toBeCloseTo(300 - 68, 10);

        g.patchGame({ shotgun: true });
        expect(g.call("barrelPosition").y).toBeCloseTo(300 - 62, 10);
    });
});

describe("damagePlayer", () => {
    it("removes one life", () => {
        g.patchGame({ hp: 3 });

        g.call("damagePlayer");

        expect(g.game.hp).toBe(2);
        expect(g.state("running")).toBe(true);
    });

    it("is ignored while the game is not running", () => {
        g.setState("running", false);
        g.patchGame({ hp: 3 });

        g.call("damagePlayer");

        expect(g.game.hp).toBe(3);
    });

    it("ends the run when the last life is lost", () => {
        g.patchGame({ hp: 1 });

        g.call("damagePlayer");

        expect(g.state("running")).toBe(false);
        expect(g.window.document.getElementById("gameOver").style.display).toBe(
            "flex"
        );
    });
});

describe("die", () => {
    it("disables auto aim and doubles its price", () => {
        g.patchGame({ autoAim: true, autoAimCost: 1000 });

        g.call("die");

        expect(g.game.autoAim).toBe(false);
        expect(g.game.autoAimCost).toBe(2000);
    });

    it("keeps permanent auto aim and its price", () => {
        g.patchGame({ permanentAutoAim: true, autoAimCost: 1000 });

        g.call("die");

        expect(g.game.autoAimCost).toBe(1000);
        expect(g.call("hasAutoAim")).toBe(true);
    });
});
