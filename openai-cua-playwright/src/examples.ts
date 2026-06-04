/**
 * Example tasks demonstrating the CUA agent capabilities.
 * Run: ts-node src/examples.ts <example-number>
 */
import "dotenv/config";
import { CUAAgent } from "./agent";
import { AgentConfig } from "./types";

const EXAMPLES = [
  {
    name: "Google Search",
    task: "Go to Google, search for 'Playwright browser automation', and tell me the title of the first organic result.",
    url: "https://www.google.com",
  },
  {
    name: "Wikipedia Lookup",
    task: "On Wikipedia, search for 'Large language model', navigate to the article, and summarize the introduction section.",
    url: "https://www.wikipedia.org",
  },
  {
    name: "Hacker News Top Story",
    task: "Go to Hacker News and tell me the title and points of the #1 story on the front page.",
    url: "https://news.ycombinator.com",
  },
  {
    name: "GitHub Trending",
    task: "Go to GitHub trending repositories page and list the top 3 trending repositories with their descriptions.",
    url: "https://github.com/trending",
  },
  {
    name: "Form Fill Demo",
    task: "Go to httpbin.org/forms/post, fill in the 'Customer name' field with 'Test User', choose 'Small' pizza size, check the 'Bacon' topping, then describe the form state without submitting.",
    url: "https://httpbin.org/forms/post",
  },
];

async function runExample(index: number) {
  const example = EXAMPLES[index];
  if (!example) {
    console.error(`Example ${index} not found. Available: 0-${EXAMPLES.length - 1}`);
    console.log("\nAvailable examples:");
    EXAMPLES.forEach((e, i) => console.log(`  ${i}: ${e.name}`));
    process.exit(1);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("OPENAI_API_KEY environment variable is required.");
    process.exit(1);
  }

  const config: AgentConfig = {
    apiKey,
    headless: process.env.HEADLESS !== "false",
    viewportWidth: 1280,
    viewportHeight: 720,
    maxIterations: 30,
  };

  console.log(`\nRunning example: ${example.name}`);
  console.log(`Task: ${example.task}\n`);

  const agent = new CUAAgent(config);
  const result = await agent.run(example.task, example.url);

  console.log("\n--- Result ---");
  console.log(`Success: ${result.success}`);
  console.log(`Iterations: ${result.iterations}`);
  console.log(`Output:\n${result.finalMessage}`);
}

const exampleIndex = parseInt(process.argv[2] ?? "0", 10);
runExample(exampleIndex).catch(console.error);
