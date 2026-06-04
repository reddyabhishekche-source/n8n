import { chromium, Browser, BrowserContext, Page } from "playwright";
import { AgentConfig, ScreenshotResult, CUAAction } from "./types";

export class PlaywrightBrowser {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
  }

  async launch(): Promise<void> {
    this.browser = await chromium.launch({
      headless: this.config.headless,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    this.context = await this.browser.newContext({
      viewport: {
        width: this.config.viewportWidth,
        height: this.config.viewportHeight,
      },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    this.page = await this.context.newPage();
    console.log(
      `Browser launched (headless=${this.config.headless}, ${this.config.viewportWidth}x${this.config.viewportHeight})`
    );
  }

  async navigate(url: string): Promise<void> {
    this.ensurePage();
    await this.page!.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    console.log(`Navigated to: ${url}`);
  }

  async screenshot(): Promise<ScreenshotResult> {
    this.ensurePage();
    const buffer = await this.page!.screenshot({ type: "png", fullPage: false });
    const base64 = buffer.toString("base64");
    const viewport = this.page!.viewportSize();
    return {
      base64,
      width: viewport?.width ?? this.config.viewportWidth,
      height: viewport?.height ?? this.config.viewportHeight,
    };
  }

  async executeAction(action: CUAAction): Promise<void> {
    this.ensurePage();
    const page = this.page!;

    switch (action.type) {
      case "screenshot":
        // screenshot is captured externally after every action; nothing to execute
        break;

      case "click":
        await page.mouse.click(action.x, action.y, {
          button: (action.button === "wheel" ? "middle" : action.button) as
            | "left"
            | "right"
            | "middle",
        });
        await page.waitForTimeout(300);
        break;

      case "double_click":
        await page.mouse.dblclick(action.x, action.y);
        await page.waitForTimeout(300);
        break;

      case "drag":
        if (action.path.length >= 2) {
          const [start, ...rest] = action.path;
          await page.mouse.move(start.x, start.y);
          await page.mouse.down();
          for (const point of rest) {
            await page.mouse.move(point.x, point.y, { steps: 5 });
          }
          await page.mouse.up();
          await page.waitForTimeout(200);
        }
        break;

      case "keypress":
        for (const key of action.keys) {
          await page.keyboard.press(mapKeyName(key));
          await page.waitForTimeout(80);
        }
        break;

      case "move":
        await page.mouse.move(action.x, action.y);
        break;

      case "scroll":
        await page.mouse.move(action.x, action.y);
        // scroll_x / scroll_y are signed pixel deltas
        await page.mouse.wheel(action.scroll_x, action.scroll_y);
        await page.waitForTimeout(200);
        break;

      case "type":
        await page.keyboard.type(action.text, { delay: 30 });
        break;

      case "wait":
        await page.waitForTimeout(1000);
        break;
    }
  }

  async close(): Promise<void> {
    await this.browser?.close();
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  private ensurePage(): void {
    if (!this.page) throw new Error("Browser not launched. Call launch() first.");
  }
}

function mapKeyName(key: string): string {
  const keyMap: Record<string, string> = {
    Return: "Enter",
    ctrl: "Control",
    cmd: "Meta",
    super: "Meta",
    alt: "Alt",
    shift: "Shift",
    tab: "Tab",
    esc: "Escape",
    escape: "Escape",
    backspace: "Backspace",
    delete: "Delete",
    home: "Home",
    end: "End",
    pageup: "PageUp",
    pagedown: "PageDown",
    space: "Space",
    arrowup: "ArrowUp",
    arrowdown: "ArrowDown",
    arrowleft: "ArrowLeft",
    arrowright: "ArrowRight",
  };
  return keyMap[key.toLowerCase()] ?? key;
}
