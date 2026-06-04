import OpenAI from "openai";
import type {
  ResponseInputItem,
  ResponseComputerToolCall,
  ResponseOutputMessage,
  ResponseCreateParamsNonStreaming,
} from "openai/resources/responses/responses";
import { PlaywrightBrowser } from "./browser";
import { AgentConfig, AgentResult } from "./types";

export class CUAAgent {
  private client: OpenAI;
  private browser: PlaywrightBrowser;
  private config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
    this.client = new OpenAI({ apiKey: config.apiKey });
    this.browser = new PlaywrightBrowser(config);
  }

  async run(task: string, startUrl: string = "https://www.google.com"): Promise<AgentResult> {
    await this.browser.launch();
    await this.browser.navigate(startUrl);

    let iterations = 0;
    let previousResponseId: string | null = null;

    try {
      const initialScreenshot = await this.browser.screenshot();

      console.log(`\nStarting CUA agent`);
      console.log(`Task: "${task}"`);
      console.log(`URL: ${startUrl}\n`);

      // Initial input: user message + screenshot of starting state
      let input: ResponseInputItem[] = [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Your task: ${task}\n\nUse the computer tool to interact with the browser. When the task is complete, say "TASK COMPLETE" followed by a brief summary.`,
            },
            {
              type: "input_image",
              image_url: `data:image/png;base64,${initialScreenshot.base64}`,
              detail: "auto",
            },
          ],
        } as ResponseInputItem,
      ];

      while (iterations < this.config.maxIterations) {
        iterations++;
        console.log(`\n--- Iteration ${iterations}/${this.config.maxIterations} ---`);

        const requestParams: ResponseCreateParamsNonStreaming = {
          model: "computer-use-preview",
          tools: [
            {
              type: "computer-preview",
              display_width: this.config.viewportWidth,
              display_height: this.config.viewportHeight,
              environment: "browser",
            },
          ],
          input,
          truncation: "auto",
          ...(previousResponseId && { previous_response_id: previousResponseId }),
        };

        const response = await this.client.responses.create(requestParams);
        previousResponseId = response.id;

        let hasComputerCall = false;
        let finalMessage = "";

        for (const item of response.output) {
          if (item.type === "message") {
            const msgItem = item as ResponseOutputMessage;
            for (const block of msgItem.content) {
              if (block.type === "output_text") {
                console.log(`Assistant: ${block.text}`);
                finalMessage = block.text;

                if (block.text.includes("TASK COMPLETE")) {
                  await this.browser.close();
                  return { success: true, finalMessage: block.text, iterations };
                }
              }
            }
          } else if (item.type === "computer_call") {
            hasComputerCall = true;
            const callItem = item as ResponseComputerToolCall;
            console.log(`Action [${callItem.call_id}]: ${JSON.stringify(callItem.action)}`);

            // Acknowledge any pending safety checks
            const acknowledgedChecks = callItem.pending_safety_checks.map((check) => ({
              id: check.id,
              code: check.code,
              message: check.message,
            }));

            // Execute the browser action
            await this.browser.executeAction(callItem.action);

            // Capture screenshot to return as tool result
            const screenshot = await this.browser.screenshot();

            // Next iteration input: just the computer_call_output item
            const outputItem: ResponseInputItem.ComputerCallOutput = {
              type: "computer_call_output",
              call_id: callItem.call_id,
              output: {
                type: "computer_screenshot",
                image_url: `data:image/png;base64,${screenshot.base64}`,
              },
              ...(acknowledgedChecks.length > 0 && {
                acknowledged_safety_checks: acknowledgedChecks,
              }),
            };

            input = [outputItem];
            break; // process one computer_call per iteration
          }
        }

        if (!hasComputerCall) {
          // Agent responded with text only — it's done
          await this.browser.close();
          return {
            success: true,
            finalMessage: finalMessage || "Agent completed.",
            iterations,
          };
        }
      }

      await this.browser.close();
      return {
        success: false,
        finalMessage: "Max iterations reached without completing the task.",
        iterations,
        error: "MAX_ITERATIONS_EXCEEDED",
      };
    } catch (error) {
      await this.browser.close();
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        finalMessage: `Agent error: ${message}`,
        iterations,
        error: message,
      };
    }
  }
}
