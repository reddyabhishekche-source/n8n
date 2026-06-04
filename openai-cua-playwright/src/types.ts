import type { ResponseComputerToolCall } from "openai/resources/responses/responses";

export interface AgentConfig {
  apiKey: string;
  headless: boolean;
  viewportWidth: number;
  viewportHeight: number;
  maxIterations: number;
}

export interface ScreenshotResult {
  base64: string;
  width: number;
  height: number;
}

// Alias the SDK action union for convenience
export type CUAAction = ResponseComputerToolCall["action"];

export interface AgentResult {
  success: boolean;
  finalMessage: string;
  iterations: number;
  error?: string;
}
