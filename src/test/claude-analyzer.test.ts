import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { analyzeJobFitWithClaude } from "@/lib/claude-analyzer";

describe("claude-analyzer API client", () => {
  const mockJobDescription = "Senior Frontend Developer position";
  const mockCvText = "Frontend Developer with 3 years experience";

  const mockValidResponse = {
    fitScore: 80,
    fitSummary: "Tienes un buen fit para el puesto",
    missingSkills: ["TypeScript", "GraphQL"],
    payGapContext: "La brecha salarial es del 15%",
    salaryNegotiationTips: ["Investiga salarios", "Destaca tus logros"],
    coverLetter: "Estimado equipo,\n\nMe interesa el puesto...",
  };

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls the API endpoint with correct parameters", async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => mockValidResponse,
    } as Response);

    await analyzeJobFitWithClaude(mockJobDescription, mockCvText);

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/analyze",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jobDescription: mockJobDescription,
          cvText: mockCvText,
          language: "es",
        }),
      })
    );
  });

  it("returns parsed result on successful response", async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => mockValidResponse,
    } as Response);

    const result = await analyzeJobFitWithClaude(mockJobDescription, mockCvText);

    expect(result).toEqual(mockValidResponse);
    expect(result.fitScore).toBe(80);
    expect(result.missingSkills).toHaveLength(2);
  });

  it("accepts a zero fit score without retrying", async () => {
    const result = { ...mockValidResponse, fitScore: 0 };
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => result } as Response);

    await expect(analyzeJobFitWithClaude(mockJobDescription, mockCvText)).resolves.toEqual(result);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { fitScore: "80" },
    { fitScore: 101 },
    { missingSkills: "TypeScript" },
    { salaryNegotiationTips: [42] },
    { fitSummary: {} },
  ])("rejects malformed analysis fields %j", async (fields) => {
    vi.useFakeTimers();
    try {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ ...mockValidResponse, ...fields }),
      } as Response);
      const check = expect(analyzeJobFitWithClaude(mockJobDescription, mockCvText))
        .rejects.toThrow("Invalid response format from API");
      await Promise.all([check, vi.runAllTimersAsync()]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("throws error when API returns error status", async () => {
    const errorMessage = "API key not configured";
    vi.mocked(global.fetch).mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => errorMessage,
    } as Response);

    await expect(
      analyzeJobFitWithClaude(mockJobDescription, mockCvText)
    ).rejects.toThrow("API Error: 500");
  });

  it("throws error when response is missing required fields", async () => {
    const invalidResponse = {
      fitScore: 80,
      // Missing other required fields
    };

    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => invalidResponse,
    } as Response);

    await expect(
      analyzeJobFitWithClaude(mockJobDescription, mockCvText)
    ).rejects.toThrow("Invalid response format from API");
  });

  it("throws error on network failure", async () => {
    vi.mocked(global.fetch).mockRejectedValue(new Error("Network error"));

    await expect(
      analyzeJobFitWithClaude(mockJobDescription, mockCvText)
    ).rejects.toThrow();
  });

  it("handles rate limit errors (429)", async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => "Rate limit exceeded",
    } as Response);

    await expect(
      analyzeJobFitWithClaude(mockJobDescription, mockCvText)
    ).rejects.toThrow("API Error: 429");
  });
});
