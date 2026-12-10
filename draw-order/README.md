# 抽签汇报顺序

移动端优先的 H5 小工具：勾选参与人后一键随机生成汇报顺序。

## 模式

- **演示模式**：未配置企业微信凭据时，使用示例人员，界面会明确标注。
- **企业微信模式**：配置凭据后，通过 OAuth 静默登录，并从通讯录拉取成员。

## 需要的 Secrets

在 Cursor App Secrets 中配置（不要在聊天中粘贴）：

| 变量 | 说明 |
| --- | --- |
| `WECOM_CORPID` | 企业 ID |
| `WECOM_AGENTID` | 自建应用 AgentId |
| `WECOM_SECRET` | 自建应用 Secret |
| `WECOM_DEPARTMENT_ID` | 可选，拉取成员的部门 ID，默认 `1` |
| `APP_BASE_URL` | 可选，应用公网根地址，用于 OAuth 回调（如 `https://your-slug.example`） |

## 企业微信侧还需配置

1. 自建应用，开通通讯录只读权限
2. 可信域名 = 应用发布后的域名
3. OAuth 回调域名与 `APP_BASE_URL` / 发布域名一致
4. 应用可见范围覆盖需要参与抽签的成员

## 本地开发

```bash
npm install
npm run dev
```

本地无凭据时自动进入演示模式。
