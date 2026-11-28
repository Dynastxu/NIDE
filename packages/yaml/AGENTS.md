# AGENTS.md — packages/yaml

1. **不抛错**：`parseYaml` 返回 `{ ok: false, error }`。抛错会让每个调用方写 try/catch，
   并丢掉位置信息。
2. **错误必须带位置**：`line` / `col` / `file` 至少给出去；拿不到时允许缺省，但不许编造。
3. **不做 schema 校验**：这里只回答"这段文本合法吗、解析成什么"，不回答"键对不对"。
4. **只处理字符串**：文件读写走 `@nide/fs`。
5. 序列化选项集中在这里（`lineWidth: 0`），不要在调用方传各种 `stringify` 选项。
6. 不新增依赖：只允许 `yaml`。
