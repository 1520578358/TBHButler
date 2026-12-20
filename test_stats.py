# -*- coding: utf-8 -*-
"""掉落和制作统计的测试。运行：python -m pytest test_stats.py"""
import json
import time

import pytest

import tbh_butler


@pytest.fixture
def history(tmp_path, monkeypatch):
    monkeypatch.setattr(tbh_butler, 'find_data_file', lambda name: str(tmp_path / name))
    return tbh_butler.History(lambda text: None)


def drop(history, at, *produced):
    with open(history.path, 'a', encoding='utf-8') as f:
        f.write(json.dumps({'eventId': str(at), 'kind': 'box-loot', 'confirmedAt': at, 'produced': [
            {'itemId': k, 'name': str(k), 'category': '其他', 'grade': '未知', 'count': n} for k, n in produced]}) + '\n')


def test_old_unnamed_drops_get_names_and_count(history):
    """新版刚出时不认识的东西只记了编号，当成“其他”没算进统计。"""
    now = time.time() * 1000
    drop(history, now, (191101, 1), (111005, 2))
    drop(history, now - 48 * 3600 * 1000, (191101, 3), (445141900, 1))
    grade, _boxes, rare, stones, drops = history.stats()
    assert stones == {'day': {'灵魂石碎片': 1}, 'all': {'灵魂石碎片': 4}}
    assert drops == {'day': 3, 'all': 7}
    assert grade['all'] == {'罕见': 2, '至宝': 1}


def test_item_counts_split_drops_and_crafted(history):
    now = time.time() * 1000
    drop(history, now, (191101, 2))
    drop(history, now - 48 * 3600 * 1000, (191101, 3), (191204, 1))
    history.record_crafted(1, [{'itemKey': 191204, 'count': 1}])
    assert history.item_counts() == {191101: [2, 5, 0, 0], 191204: [0, 1, 1, 1]}


def test_new_items_are_named():
    items = tbh_butler.load_items()
    assert items['191204'] == ['丰饶灵魂石 - 折磨', '材料', '天界']
    assert items['190004'][0] == '灵魂石 - 折磨'
    for name, base in tbh_butler.STONE_KINDS:
        assert str(base + 3) in items, name


@pytest.mark.parametrize('on,difficulty,want', [(True, 3, 3), (True, 0, 0), (False, 3, -1)])
def test_craft_setting_reaches_script(on, difficulty, want):
    cfg = dict(tbh_butler.DEFAULTS, craftAbundance=on, craftAbundanceDifficulty=difficulty)
    assert tbh_butler.runtime_config(cfg)['liteCraftStone'] == want


@pytest.mark.parametrize('own,want', [
    ({191004: 12, 191101: 2}, '做下一个还差碎片 3 个。'),
    ({191101: 9}, '做下一个还差空灵魂石 1 个。'),
    ({191004: 1, 191101: 11}, '够做 1 个丰饶灵魂石。'),
])
def test_material_text(own, want):
    assert tbh_butler.stone_material_text(own, 3).endswith(want)
