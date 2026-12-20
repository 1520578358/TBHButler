// 运行：node --test test_stash_pages.js
// 取 tbh_butler.js 里的真代码：只往已解锁的仓库里存；满了就停；读不到解锁数时不存。
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const code = cut('var STASH_PAGE_SIZE = 49;', 'function backpackCapacityState') +
    cut('function orderedStashTarget', 'function resetFullBackpackDepositState') +
    cut('// ==== TBH Butler: 只存进已解锁的仓库 ====', '// ==== TBH Butler: 按污染度切图 ====');

// pages：游戏说解锁了几页；used：每页已放几件
function rig(pages, used) {
    const c = vm.createContext({ logs: [], g_depositRetryAt: 0, tbhNewBuild: () => false, depositLog: t => c.logs.push(t), scanInventory() {},
        resolveCubeBridgeMethod: () => ({ ptr: 0, mi: 0 }), verifyManagedMethodShape() {},
        NativeFunction: function () { return () => pages; } });
    vm.runInContext(code, c);
    const byPage = Array.from({ length: 7 }, (_, i) => used[i] || 0);
    const first = byPage.findIndex(n => n < 49);
    c.g_lastSourceCounts = { stash: byPage.reduce((a, b) => a + b, 0), stashByPage: byPage,
        firstEmptyStashIndex: first < 0 ? -1 : first * 49 + byPage[first] };
    c.target = () => c.orderedStashTarget({ current: true });
    return c;
}

test('已解锁的仓库有空位：存第一个空位', () => {
    const t = rig(3, [49, 10]).target();
    assert.deepEqual([t.pageIndex, t.slotIndex], [1, 10]);
});
test('已解锁的都满了：不存进没解锁的第 4 个仓库，也不挡住合成和腐蚀', () => {
    const c = rig(3, [49, 49, 49]);
    assert.equal(c.target(), null);
    assert.equal(c.g_depositRetryAt, 0);   // 大于现在就会让整个周期算“忙”
    assert.equal(c.liteStashFullText(), '已解锁的 3 个仓库都满了');
});
test('7 个都解锁：和原来一样能存到第 7 个', () =>
    assert.equal(rig(7, [49, 49, 49, 49, 49, 49, 48]).target().flatIndex, 342));
test('读不到解锁数：报错不存，不退回 7 页', () => {
    for (const bad of [0, -1]) assert.throws(() => rig(bad, []).target(), /先不存仓/);
});
test('仓库占用按已解锁的格子算，没解锁页里的东西不算', () => {
    const c = rig(2, [49, 0, 20]);
    const usage = () => { const u = c.liteStashUsage(c.g_lastSourceCounts); return [u.used, u.capacity]; };
    assert.deepEqual(usage(), [69, 343]);   // 还没读到页数
    c.target();
    assert.deepEqual(usage(), [49, 98]);
});
