// 运行：node --test test_trade_protect.js
// 取 tbh_butler.js 里的真代码：交易船关着时，能卖的物品仍然不合成、不腐蚀、不进材料箱。
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'tbh_butler.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const code = cut('var g_liteTrade = {', 'var liteOrigTradeFloor') + cut('function liteTradeKeyReason', '// 游戏的物品移动管理器 sj') +
    cut('function liteTradeHoldRow', 'var liteTradeStartLoop');

function run(ship, protect) {
    const c = vm.createContext({
        marketPriceIsFresh: null, g_marketPriceUpdatedAt: Date.now() / 1000, g_autoTradeShipEnabled: ship, g_tradeShipMinPriceCny: 0.21,
        g_marketPriceItems: { 1: { priceCny: 0.5 }, 2: { priceCny: 0.1 }, 3: { priceCny: 9 }, 4: { priceCny: 9 } },
        g_synthesisIgnoreItemIdSet: {}, corrosionCandidate: () => true,
    });
    vm.runInContext(code, c);
    Object.assign(c.g_liteTrade, { protect, minVolume: 5, baseIgnore: { 99: true },
        demand: { 1: { buyCny: 0.3, volume: 10 }, 2: { buyCny: 0.1, volume: 99 }, 3: { buyCny: 0, volume: 10 }, 4: { buyCny: 5, volume: 1 } } });
    c.liteTradeApplyProtect();
    return { ignored: Object.keys(c.g_synthesisIgnoreItemIdSet), corrode: [1, 2, 3, 4].filter(k => c.corrosionCandidate({ itemKey: k })),
        hold: c.liteTradeHoldRow({ itemKey: 1 }) };
}

for (const ship of [true, false]) test('保护开着，交易船' + (ship ? '开' : '关') + '：只保护符合条件的', () =>
    assert.deepEqual(run(ship, true), { ignored: ['1', '99'], corrode: [2, 3, 4], hold: true }));
test('保护关、交易船关：照常合成、腐蚀', () =>
    assert.deepEqual(run(false, false), { ignored: ['99'], corrode: [1, 2, 3, 4], hold: false }));
