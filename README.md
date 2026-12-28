# 英语欢乐岛

离线 Android 英语闯关游戏，包名 `cn.joyisland.english`。最低 Android 8.0，建议使用近期更新过的系统 WebView。首页点击“开始闯关”选择年级，左上角切换档案，右上角调整声音、计时和休息提醒。

## 目前的学习内容

- 1～6 年级各两个主题，每个主题 10 个词，分成两关。仓库包含 120 个词、120 条双语例句和 244 条离线语音。
- 每关学习 5 个词。所有年级都有词卡、听力、拼写和跟读自评。三四年级另有例句填空，五六年级另有听例句选词和句子排序。
- 每题只统计第一次尝试。答错后可重试，同词的多种错误合并为一个错词。首次学完当天安排复习，之后依次间隔 1、3、7、15 天，答错则重新开始。错题连续两轮答对后移出错题本。
- 星星按关卡历史最佳记录累加，金币可换装扮。当天学习足够多的不同单词后可点击首页宝箱领取一次奖励。
- 跟读为听示范和自评，不录音，不做发音打分。应用无账号、联网、广告和付费功能。学习数据仅保存在本机。家长页可导出当前档案的 JSON 报告，导出文件仅供查看，没有导入功能。

## 工程和测试

使用 Android Studio 打开仓库根目录，安装 Android SDK Platform 35 并同步项目。应用模块为 `app`，默认构建变体为 `release`，使用 Gradle Wrapper 8.13。Android Studio 的项目设置和本机路径不会提交到 Git。

构建原签名的 release 包需要本机提供 `.signing/island.p12` 和 `.signing/password`，密钥别名为 `island`。两份文件均不随源码分发。覆盖升级已安装的应用必须使用原签名。仅查看游戏或运行前端测试无需签名，可直接打开 `app/src/main/assets/index.html`。

在本机 Android Studio 配置好 `.gradle/config.properties` 中的 `java.home` 和 `local.properties` 中的 `sdk.dir` 后，执行以下命令打包。

```sh
export JAVA_HOME="$(sed -n 's/^java.home=//p' .gradle/config.properties)"
./gradlew :app:assembleRelease :app:lintRelease
```

安装包输出到 `app/build/outputs/apk/release/app-release.apk`。在能加载 Playwright 的 Node 环境和本机 Chrome 下运行 `node tests/check.cjs`，在临时离线浏览器中测试 5 种尺寸、所有关卡、断点续学、跨日复习、档案隔离、奖励、换装、报告导出及清除确认。测试不访问手机。

前端和音频在 `app/src/main/assets/`。词表在 `words.js`，教学流程在 `play.js`，存档和复习规则在 `data.js`。背景和标题由 ImageGen 生成，界面图标和一年级词卡为原创 SVG，背景音乐由 Sound 生成，英语音频由本机 Samantha 合成。如对外发行，请先确认语音素材授权。
