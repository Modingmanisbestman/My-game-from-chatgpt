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

describe("buyAbility", () => {
    it("is ignored when the ability cannot be afforded", () => {
        g.patchGame({ cash: 999999 });

        g.call("buyAbility", "hack");

        expect(g.game.abilityHack).toBe(false);
        expect(g.game.cash).toBe(999999);
    });

    it("unlocks the ability and multiplies the next ability price by ten", () => {
        g.patchGame({ cash: 3e6 });

        g.call("buyAbility", "freeze");

        expect(g.game.abilityFreeze).toBe(true);
        expect(g.game.cash).toBe(2e6);
        expect(g.call("abilityCost")).toBe(1e7);
    });

    it("unlocks each ability type independently", () => {
        g.patchGame({ cash: 1e9 });

        g.call("buyAbility", "hack");
        g.call("buyAbility", "speed");

        expect(g.game.abilityHack).toBe(true);
        expect(g.game.abilitySpeed).toBe(true);
        expect(g.game.abilityFreeze).toBe(false);
    });
});

describe("ability activation", () => {
    it("does nothing until the ability is owned", () => {
        g.click("hackUse");

        expect(g.state("hackActive")).toBe(false);
    });

    it("activates the hack for ten seconds with a forty second cooldown", () => {
        g.patchGame({ abilityHack: true });

        g.click("hackUse");

        expect(g.state("hackActive")).toBe(true);
        expect(g.state("hackEnd")).toBe(g.clock.now + 10000);
        expect(g.state("hackCooldownEnd")).toBe(g.clock.now + 40000);
    });

    it("cannot be reused during the cooldown", () => {
        g.patchGame({ abilitySpeed: true });

        g.click("speedAbilityUse");
        g.clock.advance(20000);
        g.call("updateAbilities", g.clock.now);
        g.click("speedAbilityUse");

        expect(g.state("speedAbilityActive")).toBe(false);
    });

    it("can be reused once the cooldown expires", () => {
        g.patchGame({ abilityFreeze: true });

        g.click("freezeUse");
        g.clock.advance(20000);
        g.call("updateAbilities", g.clock.now);
        g.click("freezeUse");

        expect(g.state("freezeActive")).toBe(true);
    });
});

describe("cinema ability", () => {
    it("requires the three base abilities", () => {
        g.patchGame({ cash: 1e14, abilityHack: true, abilitySpeed: true });

        g.click("cinemaBuy");

        expect(g.game.abilityCinema).toBe(false);
        expect(g.game.cash).toBe(1e14);
    });

    it("is bought once the abilities and cash are in place", () => {
        g.patchGame({
            cash: 2e13,
            abilityHack: true,
            abilitySpeed: true,
            abilityFreeze: true
        });

        g.click("cinemaBuy");

        expect(g.game.abilityCinema).toBe(true);
        expect(g.game.cash).toBe(1e13);
    });

    it("triggers all three effects and a two minute cooldown", () => {
        g.patchGame({ abilityCinema: true });

        g.click("cinemaUse");

        expect(g.state("hackActive")).toBe(true);
        expect(g.state("speedAbilityActive")).toBe(true);
        expect(g.state("freezeActive")).toBe(true);
        expect(g.state("cinemaCooldownEnd")).toBe(g.clock.now + 120000);
    });
});

describe("updateAbilities", () => {
    it("expires effects when their duration ends", () => {
        g.patchGame({ abilityCinema: true });
        g.click("cinemaUse");

        g.clock.advance(3000);
        g.call("updateAbilities", g.clock.now);
        expect(g.state("freezeActive")).toBe(false);
        expect(g.state("hackActive")).toBe(true);

        g.clock.advance(7000);
        g.call("updateAbilities", g.clock.now);
        expect(g.state("hackActive")).toBe(false);
        expect(g.state("speedAbilityActive")).toBe(true);

        g.clock.advance(5000);
        g.call("updateAbilities", g.clock.now);
        expect(g.state("speedAbilityActive")).toBe(false);
    });

    it("labels an owned ability as active, cooling down and then ready", () => {
        g.patchGame({ abilityHack: true });
        g.click("hackUse");

        const label = () =>
            g.window.document.getElementById("hackCooldown").textContent;

        g.call("updateAbilities", g.clock.now);
        expect(label()).toBe("ACTIVE: 10s");

        g.clock.advance(15000);
        g.call("updateAbilities", g.clock.now);
        expect(label()).toBe("Cooldown: 25s");

        g.clock.advance(30000);
        g.call("updateAbilities", g.clock.now);
        expect(label()).toBe("Ready");
    });

    it("shows the price on an unowned ability and enables it only when affordable", () => {
        const buy = () => g.window.document.getElementById("hackBuy");

        g.call("updateAbilities", g.clock.now);
        expect(buy().textContent).toBe("Buy — $1.00M");
        expect(buy().disabled).toBe(true);
        expect(g.window.document.getElementById("hackUse").disabled).toBe(true);

        g.patchGame({ cash: 1e6 });
        g.call("updateAbilities", g.clock.now);
        expect(buy().disabled).toBe(false);
    });
});

describe("updateDoubleMoney", () => {
    it("shows READY while no boost is running", () => {
        g.call("updateDoubleMoney", g.clock.now);

        expect(
            g.window.document.getElementById("boostTimer").textContent
        ).toBe("READY");
    });

    it("counts down while the boost is active", () => {
        g.patchGame({ doubleMoney: true });
        g.setState("doubleMoneyEnd", g.clock.now + 30000);

        g.call("updateDoubleMoney", g.clock.now);

        expect(
            g.window.document.getElementById("boostTimer").textContent
        ).toBe("30s");
        expect(g.game.doubleMoney).toBe(true);
    });

    it("expires the boost once its end time passes", () => {
        g.patchGame({ doubleMoney: true });
        g.setState("doubleMoneyEnd", g.clock.now);

        g.call("updateDoubleMoney", g.clock.now);

        expect(g.game.doubleMoney).toBe(false);
        expect(g.call("multiplier")).toBe(1);
    });
});
