import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const html = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), "..", "index.html"),
    "utf8"
);

const ARENA_WIDTH = 800;
const ARENA_HEIGHT = 600;

/*
   The game is a single classic <script> inside index.html that touches the
   DOM, canvas and localStorage on load. The harness loads that page in jsdom
   with a stubbed 2d context and a controllable clock so the game functions can
   be exercised directly.
*/
function stubCanvas(window) {
    const ctx = new Proxy(
        {},
        {
            get(target, prop) {
                if (prop === "canvas") return {};
                if (!(prop in target)) target[prop] = () => ctx;
                return target[prop];
            },
            set(target, prop, value) {
                target[prop] = value;
                return true;
            }
        }
    );

    window.HTMLCanvasElement.prototype.getContext = () => ctx;
}

function stubLayout(window) {
    Object.defineProperty(window.HTMLElement.prototype, "clientWidth", {
        configurable: true,
        get() {
            return this.id === "arena" ? ARENA_WIDTH : 0;
        }
    });

    Object.defineProperty(window.HTMLElement.prototype, "clientHeight", {
        configurable: true,
        get() {
            return this.id === "arena" ? ARENA_HEIGHT : 0;
        }
    });
}

/**
 * Boots index.html in jsdom.
 *
 * @param {object} [options]
 * @param {string} [options.save] raw localStorage payload present before boot
 * @param {boolean} [options.verbose] forward page console output to the runner
 * @returns {{window: object, game: object, clock: {now: number, advance: (ms: number) => void},
 *   arena: {width: number, height: number}, run: (code: string) => any,
 *   click: (id: string) => void, close: () => void}}
 */
export function bootGame(options = {}) {
    let now = 1000;

    const virtualConsole = new VirtualConsole();

    if (options.verbose) virtualConsole.sendTo(console);

    /*
       jsdom refuses to navigate and reports location.reload() as a jsdomError,
       which is how a requested reload is observed here.
    */
    const reloads = [];

    virtualConsole.on("jsdomError", (error) => {
        if (/navigation/i.test(error.message)) reloads.push(error);
    });

    const dom = new JSDOM(html, {
        virtualConsole,
        runScripts: "dangerously",
        pretendToBeVisual: true,
        url: "https://localhost/",
        beforeParse(window) {
            stubCanvas(window);
            stubLayout(window);

            window.performance.now = () => now;
            window.confirm = () => false;

            if (options.save !== undefined) {
                window.localStorage.setItem("idleShooterV7", options.save);
            }
        }
    });

    const window = dom.window;

    /*
       Top level `let` bindings of a classic script (game, enemies, bullets, …)
       live in the global lexical scope and are not properties of window, so
       state is reached through eval. Function declarations are properties of
       window and can be called directly.
    */
    const run = (code) => window.eval(code);

    return {
        window,
        /** live `game` state object (re-read because loadGame reassigns it) */
        get game() {
            return run("game");
        },
        /** reads any top level game variable, e.g. state("enemies") */
        state: (name) => run(name),
        /** merges values into `game` */
        patchGame(values) {
            window.__patch = values;
            run("Object.assign(game, window.__patch)");
        },
        /** replaces a top level game variable, e.g. setState("enemies", [...]) */
        setState(name, value) {
            window.__patch = value;
            run(`${name}=window.__patch`);
        },
        arena: { width: ARENA_WIDTH, height: ARENA_HEIGHT },
        /** number of times the page asked to reload */
        get reloadCount() {
            return reloads.length;
        },
        clock: {
            get now() {
                return now;
            },
            advance(ms) {
                now += ms;
            },
            set(value) {
                now = value;
            }
        },
        run,
        /** calls a game function declaration by name */
        call: (name, ...args) => window[name](...args),
        click: (id) => window.document.getElementById(id).onclick(),
        start: () => window.document.getElementById("startButton").onclick(),
        close: () => window.close()
    };
}
