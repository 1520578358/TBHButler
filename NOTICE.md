# 来源与许可

TBH小管家是 [buguniaoOVO/TBHHelper](https://github.com/buguniaoOVO/TBHHelper)（TBH助手，by 阿丸AWan）的二次开发，基于它的 v1.4.3 发布版。
2026 年 12 月已在小黑盒征得原作者同意，可以发布打包好的 exe。名称和图标是本项目自己的，没有使用原项目的图标。

| 内容 | 来源与许可 |
| --- | --- |
| 本仓库的 Python 程序、补丁、测试、文档和图标 | 本仓库作者编写，MIT，见 [LICENSE](LICENSE) |
| `build_js.py` 里用来定位补丁的少量原版代码片段 | 来自 TBHHelper，权利归原作者 |
| 游戏内脚本主体、物品字典 | 来自 TBHHelper，权利归原作者。**不在仓库源码里**，构建时从原版 exe 中提取；发布的 exe 里含有这部分 |
| 物品名称等游戏内容 | TaskBarHero，权利归游戏的权利人 |
| 市场价格 | [TBH Index](https://tbhindex.com/) 公开接口 |
| 汇率 | [ExchangeRate-API](https://www.exchangerate-api.com/) 公开接口 |

发布的 exe 里还打包了这些第三方组件，各自适用自己的许可：

| 组件 | 许可 |
| --- | --- |
| [Frida](https://github.com/frida/frida) | [wxWindows Library Licence 3.1](https://github.com/frida/frida/blob/main/COPYING) |
| [Python](https://www.python.org/) | [PSF License](https://docs.python.org/3/license.html) |
| [Tcl/Tk](https://www.tcl.tk/) | [Tcl/Tk License](https://www.tcl.tk/software/tcltk/license.html) |
| [PyInstaller](https://pyinstaller.org/) 启动程序 | [GPL 2.0，附带允许打包任意程序的例外条款](https://pyinstaller.org/en/stable/license.html) |

原项目的 LICENSE 写明，它的 MIT 条款只覆盖 Awan 自己编写的维护代码，更早的既有代码和第三方组件保留各自权利。
原作者同意的是本项目发布 exe，不等于把原版代码改成了 MIT；你要再次修改或转发 exe，请自己先问原作者。

本项目独立维护，与游戏开发商、Valve 无关联，也不是原作者的官方版本。权利人如有异议，请提 issue。
