// 运行：node --test test_server_popup.js
// 取 tbh_butler.js 里“服务器错误提示”那一段真代码，弹窗状态和时间用假的。
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8');
const start = src.indexOf('// ==== TBH Butler: 服务器错误提示 ====');
const end = src.indexOf('// ==== TBH Butler: 自己挑材料合成 ====');
assert.ok(start > 0 && end > start);

function world() {
    const w = { now: 1e6, logs: [], pressed: [], popup: null, broken: false };
    const c = vm.createContext({
        w, Date: { now: () => w.now }, rpc: { exports: {} }, g_queue: [], ptr: () => null, isBadPtr: p => !p,
        channelLog: (k, s) => w.logs.push(s), chineseError: e => e.message,
    });
    vm.runInContext(src.slice(start, end), c);
    vm.runInContext(`liteServerPopupRead = () => {
        if (w.broken) throw new Error('字段变了');
        return Object.assign({ active: !!w.popup, visibleButton: false, fatal: false, text: '', button: 'btn' }, w.popup);
    }`, c);
    c.g_liteIssuePopup = { press: { fn: b => w.pressed.push(b), mi: 0 } };
    w.c = c;
    w.poll = seconds => { w.now += seconds * 1000; return JSON.parse(c.rpc.exports.liteserverpopup(true)); };
    w.drain = () => { for (const item of c.g_queue.splice(0)) c.liteProcessServerPopupOk(item); };
    return w;
}

test('普通提示：3 秒后点一次确认', () => {
    const w = world();
    w.popup = { visibleButton: true, text: '该商品暂时无法出售' };
    w.poll(0); w.drain();
    assert.deepEqual(w.pressed, []);
    w.poll(5); w.drain();
    assert.deepEqual(w.pressed, ['btn']);
});

test('接不上服务器的提示：不点确认，交给助手重启', () => {
    const w = world();
    w.popup = { visibleButton: true, fatal: true, text: '错误:0 ConnectionError' };
    w.poll(0);
    const r = w.poll(20); w.drain();
    assert.deepEqual(w.pressed, []);
    assert.deepEqual([r.active, r.fatal, r.ageMs], [true, true, 20000]);
});

test('“正在重试”变成“接不上”：重新计时，各记一次日志', () => {
    const w = world();
    w.popup = { text: '服务器无响应' };
    w.poll(0);
    assert.equal(w.poll(50).ageMs, 50000);
    w.popup = { visibleButton: true, fatal: true, text: 'ConnectionError' };
    assert.equal(w.poll(5).ageMs, 0);
    assert.equal(w.poll(5).ageMs, 5000);
    assert.equal(w.logs.length, 2);
    w.popup = null;
    assert.equal(w.poll(5).active, false);
    w.popup = { text: '服务器无响应' };
    const r = w.poll(5);
    assert.deepEqual([r.ageMs, r.fatal], [0, false]);
});

test('排队之后提示变成接不上的：不点', () => {
    const w = world();
    w.popup = { visibleButton: true };
    w.poll(0); w.poll(5);
    w.popup = { visibleButton: true, fatal: true };
    w.drain();
    assert.deepEqual(w.pressed, []);
});

test('读不到弹窗：把原因报出来', () => {
    const w = world();
    w.broken = true;
    assert.equal(w.poll(0).error, '字段变了');
});
