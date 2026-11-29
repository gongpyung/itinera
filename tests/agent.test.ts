import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Trip } from "@/lib/types";

const { mockIsEditorRequest, mockTripsRepo, mockChatRepo } = vi.hoisted(() => ({
  mockIsEditorRequest: vi.fn(),
  mockTripsRepo: {
    getTrip: vi.fn(),
  },
  mockChatRepo: {
    listMessages: vi.fn(),
    appendMessage: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  isEditorRequest: mockIsEditorRequest,
}));

vi.mock("@/lib/db/trips", () => ({
  defaultTripsRepo: () => mockTripsRepo,
}));

vi.mock("@/lib/db/chat", () => ({
  defaultChatRepo: () => mockChatRepo,
}));

import { POST } from "@/app/api/chat/route";
import { normalizeTurns, runAgentTurn } from "@/lib/ai/agent";

const sampleTrip: Trip = {
  id: "trip-sapporo",
  title: "삿포로",
  destination: "삿포로",
  eyebrow: "12월 17일 - 18일",
  startDate: "2026-12-17",
  endDate: "2026-12-18",
  heroImage: "",
  theme: "airbnb",
  visited: [],
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  hotel: { name: "Granbell", displayName: "그랑벨", query: "Granbell Sapporo" },
  days: [
    { id: "sp-d1", date: "2026-12-17", title: "1일차", summary: "", travelMode: "transit", stops: [] },
  ],
};

function fakeStream(chunks: any[]) {
  return (async function* () {
    for (const c of chunks) yield c;
  })();
}

function makeChatReq(rawBody: string) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: rawBody,
  });
}

describe("Gemini 4 Hydrogen agent loop", () => {
  it("normalizes turns by dropping leading assistant messages and merging consecutive same-role turns", () => {
    expect(
      normalizeTurns([
        { role: "assistant", content: "안녕하세요" },
        { role: "user", content: "안녕" },
        { role: "user", content: "삿포로 맛집 알려줘" },
        { role: "assistant", content: "네" },
      ]),
    ).toEqual([
      { role: "user", content: "안녕\n삿포로 맛집 알려줘" },
      { role: "assistant", content: "네" },
    ]);
  });

  it("stops immediately on ask_user_clarification and emits HITL clarification event", async () => {
    const events: Array<{ event: string; data: any }> = [];
    const client = {
      models: {
        generateContentStream: async () =>
          fakeStream([
            {
              candidates: [
                {
                  content: {
                    parts: [
                      { text: "식사 스타일을 먼저 고르실래요?" },
                      {
                        functionCall: {
                          name: "ask_user_clarification",
                          args: {
                            question: "저녁 메뉴는 어떤 쪽이 좋으신가요?",
                            options: ["징기스칸", "스프카레", "해산물 이자카야"],
                            allowFreeText: true,
                          },
                        },
                      },
                    ],
                  },
                },
              ],
            },
          ]),
      },
    };

    const result = await runAgentTurn({
      apiKey: "test-key",
      trip: sampleTrip,
      turns: [{ role: "user", content: "저녁 추천해서 넣어줘" }],
      emit: (event, data) => events.push({ event, data }),
      client,
    });

    expect(result.clarification?.options).toHaveLength(3);
    expect(events.some((e) => e.event === "clarification")).toBe(true);
    expect(result.proposal).toBeUndefined();
  });

  it("validates propose_itinerary_patch via normalizeOps and emits proposal without mutating trip", async () => {
    const events: Array<{ event: string; data: any }> = [];
    const client = {
      models: {
        generateContentStream: async () =>
          fakeStream([
            {
              candidates: [
                {
                  groundingMetadata: {
                    groundingChunks: [{ web: { title: "Sapporo Guide", uri: "https://example.com" } }],
                  },
                  content: {
                    parts: [
                      { text: "후보 1곳을 1일차에 넣는 제안입니다." },
                      {
                        functionCall: {
                          name: "propose_itinerary_patch",
                          args: {
                            summary: "1일차 저녁 스스키노 추가",
                            ops: [
                              {
                                op: "add_stop",
                                dayId: "sp-d1",
                                stop: { time: "19:00", name: "다루마 본점", category: "식당", query: "다루마 본점 삿포로" },
                              },
                            ],
                          },
                        },
                      },
                    ],
                  },
                },
              ],
            },
          ]),
      },
    };

    const result = await runAgentTurn({
      apiKey: "test-key",
      trip: sampleTrip,
      turns: [{ role: "user", content: "1일차에 다루마 본점 추가해줘" }],
      emit: (event, data) => events.push({ event, data }),
      client,
    });

    expect(result.proposal?.status).toBe("pending");
    expect(result.proposal?.ops).toHaveLength(1);
    expect(result.sources[0].url).toBe("https://example.com");
    expect(sampleTrip.days[0].stops).toHaveLength(0);
    expect(events.some((e) => e.event === "proposal")).toBe(true);
  });
});

describe("POST /api/chat route guards", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it("returns 401 when unauthenticated", async () => {
    mockIsEditorRequest.mockResolvedValue(false);
    const res = await POST(makeChatReq(JSON.stringify({ tripId: "trip-sapporo", message: "안녕" })));
    expect(res.status).toBe(401);
  });

  it("returns 413 when body exceeds 64KB", async () => {
    mockIsEditorRequest.mockResolvedValue(true);
    const oversized = JSON.stringify({ tripId: "trip-sapporo", message: "a".repeat(65 * 1024) });
    const res = await POST(makeChatReq(oversized));
    expect(res.status).toBe(413);
  });

  it("returns 400 on null, array, primitive, or invalid JSON body", async () => {
    mockIsEditorRequest.mockResolvedValue(true);
    for (const payload of ["null", "[]", '"hello"', "123", "{bad"]) {
      const res = await POST(makeChatReq(payload));
      expect(res.status).toBe(400);
    }
  });

  it("returns 503 when GEMINI_API_KEY is missing", async () => {
    mockIsEditorRequest.mockResolvedValue(true);
    delete process.env.GEMINI_API_KEY;
    const res = await POST(makeChatReq(JSON.stringify({ tripId: "trip-sapporo", message: "추천해줘" })));
    expect(res.status).toBe(503);
  });
});
