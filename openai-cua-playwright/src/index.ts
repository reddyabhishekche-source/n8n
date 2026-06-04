import "dotenv/config";
import { CUAAgent } from "./agent";
import { AgentConfig } from "./types";

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Error: OPENAI_API_KEY environment variable is required.");
    process.exit(1);
  }

  const config: AgentConfig = {
    apiKey,
    headless: process.env.HEADLESS !== "false" ? true : false,
    viewportWidth: parseInt(process.env.VIEWPORT_WIDTH ?? "1280", 10),
    viewportHeight: parseInt(process.env.VIEWPORT_HEIGHT ?? "720", 10),
    maxIterations: parseInt(process.env.MAX_ITERATIONS ?? "50", 10),
  };

  // Task and starting URL from CLI args or defaults
  const task = process.argv[2] ?? "Search for 'OpenAI Playwright' on Google and summarize the top result.";
  const startUrl = process.argv[3] ?? "https://www.google.com";

  console.log("OpenAI Computer Use Agent with Playwright");
  console.log("==========================================");

  const agent = new CUAAgent(config);
  const result = await agent.run(task, startUrl);

  console.log("\n==========================================");
  console.log(`Result: ${result.success ? "SUCCESS" : "FAILED"}`);
  console.log(`Iterations used: ${result.iterations}`);
  console.log(`Final message:\n${result.finalMessage}`);

  if (result.error) {
    console.error(`Error: ${result.error}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
