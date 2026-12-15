// 运行：node --test test_cube_pace.js
// 取 tbh_butler.js 的真代码（合成主流程、挑组、魔方节奏），游戏接口用假的。
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8').replace(/\r\n/g, '\n');
const fn = n => { const i = src.indexOf('\nfunction ' + n + '('); assert.ok(i > 0, n); return src.slice(i, src.indexOf('\n}\n', i) + 3); };
const a = src.indexOf('// ==== TBH Butler: 魔方少动手 ===='), section = src.slice(a, src.indexOf('// ==== TBH Butler: 魔方窗口开着时脚本让开 ===='));
assert.ok(a > 0);
const MIN = 60000;

function world() {
    const w = { now: 1e9, fills: 0, fillOk: false, logs: [], passes: [] };
    const noop = { fn() {} };
    const c = vm.createContext({
        w, Date: { now: () => w.now }, log: s => w.logs.push(s), emit() {}, chineseError: String, g_threshold: 9, g_cyclePhase: '',
        g_synthesisAutoFillRejectedGroups: {}, g_lastSynthesisAutoFillBlockedGroup: null, g_synthesisBridgeResolved: null, g_categories: {}, g_maxGrades: {},
        g_lastSnapshotCount: 0, g_lastAllGroups: [], g_lastGroups: [], g_queue: [], g_bossStageQueued: false, g_bossState: '', g_runCount: 0, g_lastResult: '',
        g_synthesisEnabled: true, g_autoCorrosionEnabled: true, g_corrosionPending: null, g_corrosionQueued: false, g_liteCraft: { enabled: true, pending: null },
        g_synthesisBatchQueued: false, g_pendingSynthesisSignature: '', liteSynthesisBusy: () => !!c.g_pendingSynthesisSignature,
        clearPendingSynthesis() { c.g_pendingSynthesisSignature = ''; },
        groupRows: () => [{ key: 'm', ready: true, count: 14 }],
        synthesisBatchFromGroup: g => ({ key: g.key, categoryKey: 'material', category: '材料', grade: '至宝', recipeTiers: [9, 8, 7, 6, 5, 4, 3, 2, 1], candidates: Array(14).fill({}), manualFallbackAllowed: false }),
        resolveSynthesisBridge: () => ({ reset: noop, selectRecipe: noop, selectSynthesisType: noop }),
        boxInventoryMutationActive: () => false, sharedGameActionWaiting: () => false, synthesisTypeFromCategory: () => 1,
        verifyCubeSlotUids() {}, selectSynthesisRecipeTier() {}, validateCubeSynthesisSelection() {},
        tryNativeSynthesisAutoFill(b, item) { w.fills++; item.autoFillFailure = '物品已加入合成忽略列表'; return false; },
        runAutoPass() { w.passes.push('synth'); }, runAutoCorrosionPass() { w.passes.push('corrosion'); return true; }, liteCraftPass() { w.passes.push('craft'); },
        processCorrosionBatch() { c.g_corrosionPending = {}; }, liteProcessCraft() { c.g_liteCraft.pending = {}; },
    });
    vm.runInContext(fn('findReadyBatch') + fn('queueNextNativeAutoFillTier') + fn('finishRecoverableSynthesisBatch') + fn('processNativeSynthesisQueueItem') + section, c);
    w.c = c;
    w.hours = h => { for (const end = w.now + h * 60 * MIN; w.now < end; w.now += 2000) {
        const batch = c.findReadyBatch([]);
        if (batch) { c.g_queue.push({ batch }); while (c.g_queue.length) c.processNativeSynthesisQueueItem(c.g_queue.shift()); }
    } };
    w.pass = () => { w.passes = []; c.runAutoPass(); c.runAutoCorrosionPass(); c.liteCraftPass(); return w.passes; };
    return w;
}

test('填不成的一组：第 0、10、40 分钟各试一轮，不再每分钟重来', () => {
    const w = world(); w.hours(1);
    assert.equal(w.fills, 3 * 9);
    assert.ok(w.logs.some(x => x.includes('10 分钟后再试')) && w.logs.some(x => x.includes('30 分钟后再试')));
});

test('腐蚀、制作提交后 6 秒内三项都不开新的，过后恢复', () => {
    for (const [run, clear] of [['processCorrosionBatch', c => { c.g_corrosionPending = null; }], ['liteProcessCraft', c => { c.g_liteCraft.pending = null; }]]) {
        const w = world();
        assert.equal(w.pass().length, 3);
        w.c[run](); clear(w.c);
        w.now += 5900; assert.deepEqual(w.pass(), []);
        w.now += 200; assert.equal(w.pass().length, 3);
    }
});

test('等结果的任务不受间隔影响，照常收尾', () => {
    const w = world(), c = w.c;
    c.processCorrosionBatch(); c.liteProcessCraft(); c.g_pendingSynthesisSignature = 's';
    assert.equal(w.pass().length, 3);
});

test('合成提交成功：开始计 6 秒，失败次数清零', () => {
    const w = world(), c = w.c;
    c.g_liteCubePace.fails.m = 2;
    vm.runInContext("litePaceOrigSynthesis = function () { g_pendingSynthesisSignature = 's'; }", c);
    c.processNativeSynthesisQueueItem({ batch: { key: 'm' } });
    c.g_pendingSynthesisSignature = '';
    assert.equal(c.g_liteCubePace.fails.m, undefined);
    assert.deepEqual(w.pass(), []);
});
