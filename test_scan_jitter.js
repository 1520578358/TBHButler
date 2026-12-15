// node --test test_scan_jitter.js
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8').replace(/\r\n/g, '\n');

function scheduler() {
    const c = vm.createContext({
        Date: { now: () => 100000 }, Math: Object.create(Math),
        g_running: true, g_intervalMs: 15000, g_liteScanJitterMs: 3000,
        g_autoBossEnabled: false, g_autoPlagueMapEnabled: true, g_bossResumeAfterReturn: false,
        g_autoOpenBoxes: true, g_boxScanIntervalMs: 30000, g_boxSweepActive: false, g_lastBoxPumpAt: 0,
        clearTimer() {}, clearBoxPumpTimer() {}, setTimeout(fn, ms) { return ms; },
    });
    for (const name of ['liteScanJitter', 'scheduleNext', 'scheduleBoxPump']) {
        const i = src.indexOf('\nfunction ' + name + '(');
        assert.ok(i > 0, name);
        vm.runInContext(src.slice(i, src.indexOf('\n}\n', i) + 3), c);
    }
    return c;
}

test('每轮独立抽取等待，自动地图缩短间隔后仍生效，到期时间与定时器一致', () => {
    const c = scheduler();
    for (const [r, extra] of [[0, 0], [0.5, 1500], [0.99999, 3000]]) {
        c.Math.random = () => r;
        c.scheduleNext(15000);
        assert.equal(c.g_timer, 10000 + extra);
        assert.equal(c.g_cycleNextDueAt, 100000 + c.g_timer);
        c.scheduleBoxPump();
        assert.equal(c.g_boxPumpTimer, 30000 + extra);
    }
    c.g_autoPlagueMapEnabled = false;
    c.scheduleNext(15000);
    assert.equal(c.g_timer, 18000);
    c.g_liteScanJitterMs = 0;
    c.scheduleNext(15000);
    c.scheduleBoxPump();
    assert.equal(c.g_timer, 15000);
    assert.equal(c.g_boxPumpTimer, 30000);
});

test('快速唤醒、忙时轮询、首次及连续开箱不额外等待', () => {
    const c = scheduler();
    c.Math.random = () => assert.fail('不应抽取随机等待');
    for (const ms of [200, 2000]) {
        c.scheduleNext(ms);
        assert.equal(c.g_timer, ms);
    }
    c.scheduleBoxPump(20);
    assert.equal(c.g_boxPumpTimer, 2000);
    c.g_boxSweepActive = true;
    c.scheduleBoxPump();
    assert.equal(c.g_boxPumpTimer, 2000);
});
