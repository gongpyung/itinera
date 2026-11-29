# Planit

Airbnb-inspired 화이트 캔버스 UI와 Pickle 스타일 AI 에이전트를 결합한 멀티 트립 여행 플래너 (v2).

## 주요 스택 및 디자인

- **Framework / Runtime:** Next.js 15 (`App Router`), React 19, TypeScript (`strict`)
- **Database:** Supabase Postgres (`@supabase/supabase-js`, 서버 전용 Service Role 키 사용)
- **AI Agent:** `@google/genai` (`gemini-4-hydrogen` 기본, SSE 스트리밍)
- **Testing:** Vitest (`vitest run`)
- **UI & 스타일:** 외부 CSS 프레임워크·컴포넌트 라이브러리 없이 순수 CSS(`app/globals.css`, `app/styles/*.css`)로 구현. 기본 `airbnb` 화이트 캔버스 테마와 6종 레거시 테마(`harbour`, `sakura`, `ocean`, `forest`, `sunset`, `monochrome`) 지원.
  - UI/CSS/레이아웃 변경 시 [`DESIGN.md`](./DESIGN.md) 및 [`AGENTS.md`](./AGENTS.md)를 먼저 확인합니다.

### 핵심 기능

- **멀티 트립 워크스페이스:** 상단 유틸리티 바에서 여행 전환(`🇯🇵삿포로`, `🇦🇺시드니`), 새 여행 생성·편집·복제·삭제, 최대 20단계 되돌리기(`trip_revisions`) 지원
- **일정 탐색 & 지도:** 일자별 바로가기(`1일`, `2일`, ...), 장소별 Google Maps embed, 숙소 기준 길찾기 및 일자별 동선(`walking` · `transit` · `driving`) 링크, 모바일 인라인 지도, `@media print` 인쇄 최적화

## 인증(Mode 1) 및 공유 흐름

1. **기본 읽기 전용 (`/`):** 별도 로그인 없이 모든 일정을 열람하고 일자 선택과 지도를 사용할 수 있습니다. 읽기 전용 상태의 방문 체크는 브라우저 `localStorage`(`itinera.visited.local.<tripId>`)에 저장됩니다.
2. **편집 잠금 해제 (`🔒 편집 모드`):** 상단 `🔒 편집 모드`를 클릭해 `APP_PASSCODE`를 입력(`POST /api/auth/unlock`)하면 `SESSION_SECRET`으로 서명된 HMAC-SHA256 `HttpOnly` 쿠키(`itinera_session`, 유효기간 30일, IP당 15분 내 5회 실패 시 속도 제한)가 발급됩니다.
   - 잠금 해제(`🔓 편집 중`) 상태에서만 여행 생성/수정/복제/삭제, DB 동기화 방문 체크, 되돌리기, 공유 링크 관리, AI 채팅이 활성화됩니다. 다시 클릭하면 읽기 전용으로 잠깁니다(`POST /api/auth/lock`).
3. **읽기 전용 공유 링크 (`/share/[token]`):** 편집자가 여행별로 토큰 링크를 발급·해지할 수 있습니다(`share_links`). 공유 URL은 단일 여행 일정만 읽기 전용으로 표시하며 편집·전환·AI 채팅 UI를 노출하지 않습니다(방문 체크는 각 브라우저 `localStorage`에만 저장).

## Pickle 스타일 AI 에이전트

데스크톱(`≥1280px`)에서는 우측 `400px` 고정 패널로, 태블릿·모바일(`<1280px`)에서는 슬라이드오버 드로어와 플로팅 버튼으로 열립니다(`POST /api/chat`, 편집 모드 전용).

- **기본 모델:** `GEMINI_MODEL` (기본값 `gemini-4-hydrogen`)
- **실시간 리서치 & 활동 피드:** 실행·완료·건너뜀 상태를 표시하는 타임라인과 함께 아래 소스를 조합해 조사합니다.
  - **Google Search Grounding** (`googleSearch`)
  - **Naver Search Open API** (`search_naver`: 블로그·카페·웹 문서, `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET`)
  - **Google Places API (New)** (`lookup_place`: 공식 주소·영업시간·평점·좌표·지도 링크, `GOOGLE_PLACES_API_KEY`)
- **HITL(Human-in-the-Loop) 편집:**
  - 조건이 모호할 때 2~4개의 빠른 선택 칩과 직접 입력란으로 먼저 확인(`ask_user_clarification`)
  - 조사 후 서버 검증·정규화(`lib/ops.ts`)를 거친 패치 카드(`+ 추가`, `~ 수정`, `- 삭제`, `↕ 이동`) 생성(`propose_itinerary_patch`)
  - 1클릭 `[일정에 적용하기]` (버전 낙관적 잠금 검사 + 변경 행 하이라이트) / `[건너뛰기]` 및 즉시 `[되돌리기]` 지원

## 로컬 실행 설정

### 1. 패키지 설치

```bash
npm install
```

### 2. Supabase 스키마 적용

Supabase SQL Editor에서 [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql)을 실행해 테이블(`trips`, `trip_revisions`, `chat_messages`, `share_links`)과 RLS를 생성합니다. 서버 API 라우트가 `SUPABASE_SERVICE_ROLE_KEY`로 접근합니다.

### 3. 환경 변수 (`.env.local`)

[`.env.example`](./.env.example)을 복사해 `.env.local`을 만들고 값을 채웁니다.

```bash
cp .env.example .env.local
```

```dotenv
# Supabase (required)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Mode 1 edit lock & session signing (required)
APP_PASSCODE=
SESSION_SECRET=

# Google Gemini 4 Hydrogen (required for AI chat)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-4-hydrogen

# NAVER API HUB (Naver Cloud Platform) Search API — Client ID / Client Secret (recommended for Korean research)
NAVER_CLIENT_ID=
NAVER_CLIENT_SECRET=

# Google Places API New (recommended for verified hours/ratings/coordinates)
GOOGLE_PLACES_API_KEY=
```

- `NAVER_*` 또는 `GOOGLE_PLACES_API_KEY`가 비어 있어도 해당 단계만 건너뛰고 Google Search Grounding으로 동작합니다.

### 4. 개발 서버 실행 및 시드 데이터

```bash
npm run dev
```

`http://localhost:3000`에 처음 접속하면 `trips` 테이블이 비어 있을 때 내장 시드 여행 2건(`삿포로 겨울 여행 ❄️`, `콩부부 시드니 여행`)이 자동으로 삽입됩니다.

## 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | Next.js 개발 서버 실행 |
| `npm test` | Vitest 단위·라우트 테스트 실행 (`vitest run`) |
| `npm run typecheck` | TypeScript 타입 검사 (`tsc --noEmit`) |
| `npm run build` | 프로덕션 빌드 (`next build`) |
| `npm start` | 빌드된 프로덕션 서버 실행 (`next start`) |

## Vercel 배포 참고사항

- **Runtime & Node 버전:** Next.js 15 App Router 표준 프리셋으로 배포하며 Node.js 22 LTS 환경을 권장합니다. `/api/chat`은 SSE 스트리밍을 위해 `runtime = "nodejs"`, `maxDuration = 60`을 사용합니다(Vercel 플랜별 최대 함수 실행 시간 한도를 확인하세요).
- **환경 변수:** `.env.example`의 모든 키를 Vercel Project Settings → Environment Variables에 등록하세요. 모든 비밀키는 서버 전용이며 `NEXT_PUBLIC_` 접두사를 사용하지 않습니다.
- **데이터베이스:** 배포 전 프로덕션 Supabase 프로젝트에 `supabase/migrations/001_init.sql`을 적용하면 첫 요청 시 기본 시드 일정이 자동 생성됩니다.
