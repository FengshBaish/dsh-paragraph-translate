# @local/dsh-translate

DSH（DeepSeek Harness）插件：带左侧栏入口的两栏翻译面板。

- 左栏输入/粘贴原文，右栏流式显示译文
- 上方：源语言 / 目标语言选择，二者可一键对调
- 模型下拉来自 DSH 当前可用的模型，并按模型提供「思考强度」选择
- `Ctrl+Enter` 翻译，翻译中可停止；结果可复制

完整说明见 [docs/DETAIL.md](docs/DETAIL.md)。

## 安装

```
plugin_manager action=install_bundle target="D:\deepseek\WORKALPHA\plugins\dsh-translate"
```

安装后侧栏出现「翻译」入口；点击即打开面板。
