// 运行：node --test test_map_rule.js
// 按污染度切图：日志写的原因要和实际一致；两个数之间玩家自己进了瘟疫就留下。
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8');
const at = src.indexOf('\nfunction liteRunNormalMapPass(');
assert.ok(at > 0);

function message(pollution) {
    const said = [], queue = [];
    const c = vm.createContext({
        currentAutoBossStage: () => ({ stageKey: 2, name: '瘟疫之地' }), liteNormalTarget: () => ({ stage: { stageKey: 1, name: '3-9' } }),
        g_liteMapRule: { normalStageKey: 1, enter: 500, leave: 100 }, g_liteMapPollution: pollution,
        g_liteNormalAwait: null, g_liteNormalQueued: false, g_liteNormalRoute: null, g_liteNormalNextCheckAt: 0,
        currentStageIsBossOrPumpkin: () => false, g_bossReturnContext: null, g_eventDungeonContext: null,
        liteMapSafeAt: () => 0, mapSwitchMutationBusy: () => false, ensureUpdateHook: () => true,
        g_queue: queue, liteStageName: s => s.name, liteSetMapResult: s => said.push(s), chineseError: String,
    });
    vm.runInContext(src.slice(at, src.indexOf('\n}\n', at) + 3) + 'liteRunNormalMapPass();', c);
    assert.equal(queue.length, 1);
    return said.join();
}

test('低于下限', () => assert.equal(message(99), '污染度 99 低于 100，准备从 瘟疫之地 回到 3-9'));
test('两个数之间', () => {
    assert.equal(message(417), '污染度 417 还没到 500，去向仍是普通图，准备从 瘟疫之地 回到 3-9');
    assert.ok(!message(100).includes('低于'));
});

// 取切图去向那一段真代码，地图和污染度用假的。每一步返回这一轮走的是哪条路。
function world() {
    const w = { pollution: 300, type: 0, logs: [] };
    const from = src.indexOf('var liteOrigPlaguePass = runAutoPlagueMapPass;');
    const c = vm.createContext({
        w, runAutoPlagueMapPass: () => 'plague', liteRunNormalMapPass: () => 'normal',
        g_liteMapRule: { enabled: true, enter: 500, leave: 100 }, g_autoPlagueMapEnabled: true, g_running: true,
        g_liteNormalRoute: null, g_autoPlagueUiRoute: null, g_autoPlagueSwitchQueued: false, g_autoPlagueAwaitingStage: null,
        g_autoPlaguePortalCloseQueued: false, g_liteMapWant: '', g_liteMapLeftPlague: false, g_liteNormalAwait: null,
        g_autoPlagueNextCheckAt: 0, g_liteNormalNextCheckAt: 0, liteReadPollution: () => w.pollution,
        currentAutoBossStage: () => w.type == null ? null : { stageType: w.type },
        liteSetMapResult() {}, channelLog: (k, s) => w.logs.push(s),
    });
    vm.runInContext(src.slice(from, src.indexOf('\n};\n', from) + 4), c);
    w.c = c;
    w.step = (pollution, type) => { w.pollution = pollution; w.type = type; return c.runAutoPlagueMapPass(); };
    return w;
}
const NORMAL = 0, PLAGUE = 2;

test('两个数之间自己进瘟疫：留下，降到下限再回去', () => {
    const w = world();
    assert.equal(w.step(315, NORMAL), 'normal');
    assert.equal(w.step(417, PLAGUE), 'plague');
    assert.ok(w.logs.at(-1).includes('你自己进了瘟疫之地'));
    assert.equal(w.step(100, PLAGUE), 'plague');
    assert.equal(w.logs.length, 2);
    assert.equal(w.step(99, PLAGUE), 'normal');
});

test('低于下限时自己进瘟疫：照旧拉回', () => {
    const w = world();
    w.step(50, NORMAL);
    assert.equal(w.step(50, PLAGUE), 'normal');
});

test('降到下限后还没离开瘟疫，污染度又涨回来：照样回普通图', () => {
    const w = world();
    w.step(600, PLAGUE);
    assert.equal(w.step(99, PLAGUE), 'normal');
    assert.equal(w.step(120, PLAGUE), 'normal');
    assert.equal(w.step(120, NORMAL), 'normal');
    assert.equal(w.step(120, PLAGUE), 'plague');
});

test('去了别的普通图：照旧回设定的图；读不到地图时不乱改', () => {
    const w = world();
    w.step(300, NORMAL);
    assert.equal(w.step(300, 1), 'normal');
    assert.equal(w.step(300, null), 'normal');
});

test('正在回普通图、等游戏确认时：不算自己进的', () => {
    const w = world();
    w.step(300, NORMAL);
    w.c.g_liteNormalAwait = {};
    assert.equal(w.step(300, PLAGUE), 'normal');
});
