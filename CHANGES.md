# Changes

## [2.3.1] - 2026-03-23

### Fixed

- **Found Error:** `Error: ADM-ZIP: Invalid or unsupported zip format. No END header found` when downloading a document using `getDocument` or `getXbrlOriginalFile` with an invalid receipt number or when a file does not exist.
  - **Cause:** When an error occurs, the OpenDART API responds with an XML payload containing an error code (e.g., status `014`), instead of a ZIP archive. The client was always assuming a ZIP archive or a JSON payload, passing the XML string to `AdmZip` and causing a crash.
  - **Successful Fix:** Added a check for XML error payloads (verifying if the buffer starts with `<` ASCII 60) in the buffer response. The XML is parsed, and if the status code is not `'000'`, an appropriate `Error` is thrown with the OpenDART API message.

## [2.3.0] - 2026-02-27

### Added

- **Search Disclosures Filtering and Limiting**: Added `exclude_words` and `limit` parameters to the `search_disclosures` tool.
  - `exclude_words`: Allows filtering out results that contain specific comma-separated keywords in their report name.
  - `limit`: Restricts the maximum number of results returned after fetching and sorting.

## [2.2.0] - 2026-02-22

### Enhanced

- **Optimized Tool Descriptions for LLM Behavior**: Updated descriptions across all MCP tools to guide the LLM in choosing correct parameters for temporal queries (latest/recent data).
- **Manual Disclosure Sorting**: Implemented manual sorting in the `OpenDartClient` to ensure the `search_disclosures` tool correctly orders results (defaulting to date descending). This addresses the issue where the API backend's sorting was ineffective.
- **Improved Parameter Guidance**: Added explicit instructions for `bgn_de`, `end_de`, `bsns_year`, and `reprt_code` across multiple tools to reduce hallucination and improve data retrieval accuracy.

## [2.1.0] - 2026-02-21

### Added

- Refactored server to use modern `StreamableHTTPServerTransport` for HTTP/SSE.
- Implemented robust multi-client support by dynamically allocating `McpServer` instances per session.
- Added session routing using the `mcp-session-id` header.
- Implemented automatic stale session cleanup (1-hour timeout).
- Added more detailed debug logs for transport troubleshooting.

## [1.2.2] - 2026-02-21

- Refactored SSE server implementation to support **multiple concurrent client connections**.
- Resolved the "Already connected to a transport" error by creating a dedicated `McpServer` instance per SSE session.
- Implemented session tracking using a `sessions` Map and correctly routing messages to individual transports based on `sessionId`.
- Extracted tool registration into a reusable `registerAllTools` function.

## [1.2.1] - 2026-02-21

- Fixed `MODULE_NOT_FOUND` error in Docker container by moving several runtime dependencies (`@modelcontextprotocol/sdk`, `axios`, `better-sqlite3`, `dotenv`, `zod`) from `devDependencies` to `dependencies` in `package.json`.
- Updated `README.md` with instructions on how to build the Docker image locally from source.

## [1.2.0] - 2026-02-21

- Added support for **SSE (Server-Sent Events)** transport to enable compatibility with n8n and other remote MCP clients.
- Implemented `/sse` and `/messages` endpoints using `SSEServerTransport`.
- Added a `--sse` command-line flag and `MCP_TRANSPORT=sse` environment variable to switch between `stdio` and `sse` modes.
- Added a `start:sse` NPM script for easier deployment.
- Created a `Dockerfile` and `docker-compose.yml` for containerized deployment.
- Updated documentation with n8n integration guides.

## [1.1.0] - 2026-02-21

### Added

- Multi-layer token usage reduction pipeline in `src/utils.ts`.
- `sanitizeResponse`: Recursively removes `null`, `undefined`, empty strings, and empty arrays.
- `factorCommonFields`: Extracts redundant fields across list items into a top-level `common` object.
- XML Content Optimization: Automatically parses XML content to JSON, removes boilerplate, and flattens redundant `#text` wrappers.
- JSON minification: Removed indentation from all tool outputs.
- Unit tests for optimization utilities in `tests/utils.test.ts`.

## [1.0.0] - 2026-02-21

- Enhanced all 18 MCP tools with robust parameter hints to improve LLM accuracy:
  - Added strict Regex validation for `corp_code` (8 digits), `rcept_no` (14 digits), and dates (8 digits).
  - Implemented exhaustive `Enums` for `reprt_code` (Report Types), `idx_cl_code` (Indicators), and `sj_div` (XBRL Taxonomy).
  - Improved `describe()` strings for all parameters, providing clear format guidance (e.g., `YYYYMMDD`) and contextual examples.
  - This significantly reduces "parameter hallucination" by providing the LLM with both semantic and structural constraints in the MCP tool definitions.

- Improved cache reliability and portability:
  - Changed the default cache path to `~/.opendart-mcp/cache.db` to avoid "readonly database" or permission errors when the server is executed from restricted environments.
  - Made the SQLite cache initialization non-fatal; the MCP server will now gracefully continue even if the local database cannot be opened or written to.
  - Added a diagnostic log in `index.ts` to surface the resolved cache path for easier troubleshooting.

- Refactored `McpServer` tools API to use the new `registerTool` method instead of the deprecated `McpServer.tool` method. All 18 tools were migrated to explicitly use `z.object()` wrapped schemas inside a configuration object, improving type safety as per the updated `@modelcontextprotocol/sdk` documentation.

- Added 3 consolidated MCP tools covering the OpenDART DS004, DS005, and DS006 API groups:
  - `get_equity_disclosure_info` (DS004 - 2 APIs)
  - `get_major_issues_report_info` (DS005 - 36 APIs)
  - `get_registration_statement_info` (DS006 - 6 APIs)
  - These tools use a human-readable `target_api` Enum to route requests dynamically, significantly expanding the server's coverage of corporate actions and reports without protocol bloat.
- Added 6 new MCP tools to fully cover the OpenDART DS003 API group (Financial Statements):
  - `get_multiple_companies_major_accounts` (DS003)
  - `get_single_company_all_accounts` (DS003)
  - `get_xbrl_taxonomy` (DS003)
  - `get_single_company_major_indicators` (DS003)
  - `get_multiple_companies_major_indicators` (DS003)
  - `get_xbrl_original_file` (DS003)
  - Also mapped `get_financial_statement` to explicitly use `fnlttSinglAcnt.json` to properly fetch single company major accounts.
  - **Limitation Discovered:** For `get_xbrl_original_file`, the extracted XBRL files can include `.txt`, `.htm`, `.xsd`, and `.xbrl` file extensions alongside traditional XML. Adjusted parsing to ingest all these typical archive structures instead of relying only on `.xml`.
- Added `get_document` MCP tool to retrieve the full original disclosure document (in XML format) from OpenDART. Uses the 14-digit receipt number (`rcept_no`) to download and extract the ZIP archive in memory, returning the XML contents.
  - **Found Error:** `TypeError: () => ({ getEntries: ... }) is not a constructor` when running `vitest` for `adm-zip` mock.
  - **Cause:** `adm-zip` exports a constructor, but the mock was returning a function, causing test failure upon `new AdmZip(buffer)`.
  - **Successful Fix:** Refactored the Vitest mock to use a standard ES6 `class MockAdmZip` with a `getEntries` method.
  - **Found Error:** Failed to properly bubble the API error response when the `rcept_no` is invalid (the API returns JSON instead of a ZIP). The JSON parsing `try-catch` was mistakenly swallowing the validation error.
  - **Successful Fix:** Separated the JSON `try-catch` from the logical `status !== '000'` check to ensure errors bubble up correctly.
  - **Limitation Discovered:** The extracted `document.xml` file often contains raw HTML embedded directly inside the XML structure, meaning additional HTML stripping/parsing is needed if raw text is desired.
- Added `get_periodic_report_info` tool to support 27 additional APIs from the OpenDART DS002 group (Periodic Reports). This tool consolidates features like dividend details, treasury stock status, shareholder information, and executive compensations via an easy-to-use API categorization (`PeriodicReportApiType`).
  - **Found Error:** OpenDART API threw an error (Code: 101, "잘못된 URL입니다") when fetching the Employee Status.
  - **Cause:** The official OpenDART API guide documentation incorrectly lists `empStat` as the API target, but the actual endpoint is `empSttus.json`.
  - **Successful Fix:** Corrected the endpoint mapping in `src/index.ts` from `empStat` to `empSttus`, rebuilt the project, and successfully fetched LG Electronics' employee status.
  - **Limitation Discovered:** While OpenDART provides structured data APIs, deep unstructured text in specific disclosures (like board resolutions for dividends) cannot be fetched directly via these APIs. Such documents must be read directly from the DART viewer website (`dart.fss.or.kr`) using the receipt number (`rcpNo`).
- Added `search_corpcode` MCP tool to search for OpenDART corporate codes locally using SQLite persistence.
  - **Found Bug:** The `corp_code` and `stock_code` values stored in the local SQLite cache were missing their leading zeros if they happened to be parsed as numeric by the XML engine, breaking downstream API calls which require 8-digit and 6-digit strings respectively.
  - **Successful Fix:** Explicitly padded `corp_code` to 8 characters and `stock_code` to 6 characters prior to Database insertion. Additionally updated the cache query logic to allow searching strictly by 8-digit `corp_code` as well.
- Initial project setup.

## 2026-12-17 — CorpCode 메모리 부족(OOM) 수정

- `search_corpcode`가 Render Free(512MB)에서 기업코드 XML 전체를 객체 트리로 파싱하다 힙 한도(~259MB)에서 죽던 문제 수정
  - `src/api/corpcode.ts`: `<list>` 블록을 한 건씩 읽는 저메모리 파서
  - `SqliteCache.insertCorpCodes`: 제너레이터를 받아 한 트랜잭션으로 저장(중간에 죽어도 일부만 저장된 표가 남지 않음)
  - 동시 요청 시 다운로드·저장을 한 번만 수행
  - DART 오류 응답(키 오류 등)을 명확한 메시지로 표시
  - 115,001건 합성 데이터 기준 최대 메모리 443MB → 223MB, 힙 128MB에서도 정상 완료
- 기업코드 DB를 이미지 빌드 시점에 생성 (`src/scripts/build-corpcode-db.ts`)
  - API 키는 BuildKit secret(`opendart_api_key`)으로만 전달, 이미지에 남지 않음
  - 키가 없으면 건너뛰고 서버 시작 시 백그라운드로 내려받음
- GitHub Actions: `OPENDART_API_KEY` 시크릿 전달, 매주 월요일 자동 재빌드, amd64만 빌드, 선택적 Render Deploy Hook 호출
